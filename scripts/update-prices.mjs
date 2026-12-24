/**
 * 每日抓取臺灣證券交易所（TWSE）與櫃買中心（TPEx）OpenAPI 收盤價，
 * 透過 firebase-admin 寫入 Firestore `marketPrices/{symbol}`。
 *
 * 設計原則（PRD N4）：
 * - 每筆報價皆記錄 `priceDate`（交易日期）、`source`、`fetchedAt`。
 * - 非交易日或抓不到新資料時，保留舊值並記錄警告，絕不以舊價冒充新日期。
 *
 * 使用方式：
 *   FIREBASE_SERVICE_ACCOUNT='<service-account-json>' node scripts/update-prices.mjs
 */

import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const TWSE_URL = 'https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL';
const TPEX_URL = 'https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes';

function rocToIso(rocDate) {
  // e.g. "1151224" -> "2026-12-24"
  const clean = String(rocDate || '').replace(/[^0-9]/g, '');
  if (clean.length !== 7) return null;
  const year = Number(clean.slice(0, 3)) + 1911;
  const month = clean.slice(3, 5);
  const day = clean.slice(5, 7);
  return `${year}-${month}-${day}`;
}

function parsePrice(val) {
  const num = Number(String(val ?? '').replace(/,/g, '').trim());
  return Number.isFinite(num) && num > 0 ? num : null;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'WealthNote-PriceUpdater/1.0' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.json();
}

async function main() {
  const rawCred = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!rawCred) {
    throw new Error('缺少環境變數 FIREBASE_SERVICE_ACCOUNT');
  }
  const serviceAccount = JSON.parse(rawCred);
  initializeApp({ credential: cert(serviceAccount) });
  const db = getFirestore();

  const records = [];

  try {
    const twseRows = await fetchJson(TWSE_URL);
    for (const row of twseRows) {
      const symbol = String(row.Code ?? '').trim();
      const name = String(row.Name ?? '').trim();
      const close = parsePrice(row.ClosingPrice);
      const priceDate = rocToIso(row.Date);
      if (symbol && close && priceDate) {
        records.push({
          symbol,
          name,
          close,
          priceDate,
          market: 'TWSE',
          source: 'TWSE OpenAPI',
        });
      }
    }
    console.log(`TWSE parsed: ${records.length}`);
  } catch (err) {
    console.error('TWSE fetch failed:', err);
  }

  const twseCount = records.length;
  try {
    const tpexRows = await fetchJson(TPEX_URL);
    for (const row of tpexRows) {
      const symbol = String(row.SecuritiesCompanyCode ?? '').trim();
      const name = String(row.CompanyName ?? '').trim();
      const close = parsePrice(row.Close);
      const priceDate = rocToIso(row.Date);
      if (symbol && close && priceDate) {
        records.push({
          symbol,
          name,
          close,
          priceDate,
          market: 'TPEx',
          source: 'TPEx OpenAPI',
        });
      }
    }
    console.log(`TPEx parsed: ${records.length - twseCount}`);
  } catch (err) {
    console.error('TPEx fetch failed:', err);
  }

  if (records.length === 0) {
    console.warn('No valid price records fetched. Keeping existing Firestore data unchanged.');
    return;
  }

  // Batch write in chunks of 400 (Firestore batch limit is 500)
  const chunkSize = 400;
  let written = 0;
  for (let i = 0; i < records.length; i += chunkSize) {
    const batch = db.batch();
    const slice = records.slice(i, i + chunkSize);
    for (const rec of slice) {
      const ref = db.collection('marketPrices').doc(rec.symbol);
      batch.set(
        ref,
        {
          symbol: rec.symbol,
          name: rec.name,
          close: rec.close,
          priceDate: rec.priceDate,
          market: rec.market,
          source: rec.source,
          fetchedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
    written += slice.length;
  }

  console.log(`Successfully updated ${written} marketPrices documents.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
