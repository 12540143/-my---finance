import {
  Account,
  AllocationTarget,
  AssetClass,
  Currency,
  FxRate,
  HoldingSummary,
  Horizon,
  ManualAsset,
  MarketPrice,
  PortfolioSummary,
  Snapshot,
  Trade,
  Transaction,
} from '../types/finance';
import {
  ACCOUNT_ASSET_CLASS_MAP,
  ASSET_CLASS_LABELS,
  ASSET_CLASS_ORDER,
  LIABILITY_TYPES,
} from './constants';
import { fromMinorUnit, previousMonthKey, todayIso } from './format';

/**
 * 將任意幣別（整數最小單位）換算為新台幣整數（元）。
 */
export function convertToTwd(
  amountMinor: number,
  currency: Currency,
  fxRates: Record<string, FxRate>
): number {
  const major = fromMinorUnit(amountMinor, currency);
  if (currency === 'TWD') return Math.round(major);
  const rate = fxRates[`${currency}_TWD`]?.rate ?? 32;
  return Math.round(major * rate);
}

/**
 * 取得某個幣別換算成 TWD 的單價倍率。
 */
export function fxMultiplier(currency: Currency, fxRates: Record<string, FxRate>): number {
  if (currency === 'TWD') return 1;
  return fxRates[`${currency}_TWD`]?.rate ?? 32;
}

/**
 * 計算每個帳戶的即時餘額（帳戶幣別整數最小單位）：
 * 餘額 = 期初餘額 + 所有涉及該帳戶的交易。
 */
export function calculateAccountBalances(
  accounts: Account[],
  transactions: Transaction[]
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const acc of accounts) {
    balances[acc.id] = acc.openingBalance;
  }

  for (const tx of transactions) {
    if (tx.type === 'income') {
      balances[tx.accountId] = (balances[tx.accountId] ?? 0) + tx.amount;
    } else if (tx.type === 'expense') {
      balances[tx.accountId] = (balances[tx.accountId] ?? 0) - tx.amount;
    } else if (tx.type === 'transfer') {
      balances[tx.accountId] = (balances[tx.accountId] ?? 0) - tx.amount;
      if (tx.toAccountId) {
        balances[tx.toAccountId] = (balances[tx.toAccountId] ?? 0) + tx.amount;
      }
    } else if (tx.type === 'adjust') {
      balances[tx.accountId] = (balances[tx.accountId] ?? 0) + tx.amount;
    }
  }

  return balances;
}

export interface MonthlyReport {
  month: string;
  incomeTwd: number;
  expenseTwd: number;
  netTwd: number;
  prevIncomeTwd: number;
  prevExpenseTwd: number;
  expenseDeltaTwd: number;
  expenseDeltaPct: number | null;
  categoryTotals: { categoryId: string; amountTwd: number; sharePct: number }[];
  transactionCount: number;
}

/**
 * 計算指定月份的收支月報。
 * 轉帳（transfer）與餘額調整（adjust）不計入收支。
 */
export function calculateMonthlyReport(
  transactions: Transaction[],
  monthKey: string,
  fxRates: Record<string, FxRate>
): MonthlyReport {
  const prevKey = previousMonthKey(monthKey);
  let incomeTwd = 0;
  let expenseTwd = 0;
  let prevIncomeTwd = 0;
  let prevExpenseTwd = 0;
  let transactionCount = 0;
  const byCategory: Record<string, number> = {};

  for (const tx of transactions) {
    const txMonth = tx.date.slice(0, 7);
    if (txMonth !== monthKey && txMonth !== prevKey) continue;
    if (txMonth === monthKey) transactionCount += 1;

    if (tx.type === 'transfer' || tx.type === 'adjust') continue;
    const twd = convertToTwd(tx.amount, tx.currency, fxRates);

    if (txMonth === monthKey) {
      if (tx.type === 'income') {
        incomeTwd += twd;
      } else if (tx.type === 'expense') {
        expenseTwd += twd;
        const catId = tx.categoryId || 'exp-other';
        byCategory[catId] = (byCategory[catId] ?? 0) + twd;
      }
    } else {
      if (tx.type === 'income') prevIncomeTwd += twd;
      else if (tx.type === 'expense') prevExpenseTwd += twd;
    }
  }

  const categoryTotals = Object.entries(byCategory)
    .map(([categoryId, amountTwd]) => ({
      categoryId,
      amountTwd,
      sharePct: expenseTwd > 0 ? (amountTwd / expenseTwd) * 100 : 0,
    }))
    .sort((a, b) => b.amountTwd - a.amountTwd);

  const expenseDeltaTwd = expenseTwd - prevExpenseTwd;
  const expenseDeltaPct = prevExpenseTwd > 0 ? (expenseDeltaTwd / prevExpenseTwd) * 100 : null;

  return {
    month: monthKey,
    incomeTwd,
    expenseTwd,
    netTwd: incomeTwd - expenseTwd,
    prevIncomeTwd,
    prevExpenseTwd,
    expenseDeltaTwd,
    expenseDeltaPct,
    categoryTotals,
    transactionCount,
  };
}

/**
 * 計算兩日期相差天數（b - a）。
 */
export function daysBetween(aIso: string, bIso: string): number {
  const a = Date.parse(`${aIso}T00:00:00Z`);
  const b = Date.parse(`${bIso}T00:00:00Z`);
  return (b - a) / 86_400_000;
}

/**
 * 計算兩個日期之間的工作日（週一至週五）數量，用於判斷報價是否超過 1 個交易日未更新。
 */
export function tradingDaysSince(priceDateIso: string, refDateIso = todayIso()): number {
  const start = new Date(`${priceDateIso}T00:00:00Z`);
  const end = new Date(`${refDateIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    return 0;
  }
  let count = 0;
  const cur = new Date(start);
  cur.setUTCDate(cur.getUTCDate() + 1);
  while (cur <= end) {
    const dow = cur.getUTCDay();
    if (dow !== 0 && dow !== 6) count += 1;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

export function isPriceStale(priceDateIso: string | null, refDateIso = todayIso()): boolean {
  if (!priceDateIso) return true;
  return tradingDaysSince(priceDateIso, refDateIso) > 1;
}

/**
 * 資金加權年化報酬率（XIRR）：
 * 求解 sum(C_i / (1 + r)^((d_i - d_0) / 365)) = 0
 * 回傳百分數（例如 0.1234 -> 12.34）。無法收斂時回傳 null。
 */
export function calculateXirr(cashFlows: { date: string; amount: number }[]): number | null {
  if (cashFlows.length < 2) return null;

  const sorted = [...cashFlows]
    .filter((cf) => Number.isFinite(cf.amount) && cf.amount !== 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length < 2) return null;
  const hasPos = sorted.some((cf) => cf.amount > 0);
  const hasNeg = sorted.some((cf) => cf.amount < 0);
  if (!hasPos || !hasNeg) return null;

  const d0 = sorted[0].date;
  const items = sorted.map((cf) => ({
    t: daysBetween(d0, cf.date) / 365,
    c: cf.amount,
  }));

  if (items[items.length - 1].t <= 0) return null;

  const npv = (r: number) =>
    items.reduce((sum, item) => sum + item.c / Math.pow(1 + r, item.t), 0);

  const dNpv = (r: number) =>
    items.reduce((sum, item) => sum - (item.t * item.c) / Math.pow(1 + r, item.t + 1), 0);

  // Attempt Newton-Raphson first
  let rate = 0.1;
  for (let i = 0; i < 60; i++) {
    if (rate <= -0.9999) break;
    const f = npv(rate);
    const df = dNpv(rate);
    if (!Number.isFinite(f) || !Number.isFinite(df) || Math.abs(df) < 1e-12) break;
    const next = rate - f / df;
    if (!Number.isFinite(next) || next <= -0.9999 || next > 1000) break;
    if (Math.abs(next - rate) < 1e-9 && Math.abs(f) < 1e-5) {
      return next * 100;
    }
    rate = next;
  }

  // Fallback: Bisection search across reasonable range [-99%, +500%]
  let low = -0.99;
  let high = 5.0;
  let fLow = npv(low);
  let fHigh = npv(high);

  if (!Number.isFinite(fLow) || !Number.isFinite(fHigh)) return null;

  // Expand upper bound if needed
  let expansions = 0;
  while (fLow * fHigh > 0 && expansions < 10) {
    high *= 2;
    fHigh = npv(high);
    expansions += 1;
  }
  if (fLow * fHigh > 0) return null;

  for (let i = 0; i < 120; i++) {
    const mid = (low + high) / 2;
    const fMid = npv(mid);
    if (!Number.isFinite(fMid)) return null;
    if (Math.abs(fMid) < 1e-6 || high - low < 1e-9) {
      return mid * 100;
    }
    if (fLow * fMid <= 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }

  return ((low + high) / 2) * 100;
}

/**
 * 依平均成本法計算整體與各標的投資績效（PRD F5）。
 * 支援：buy、sell、cashDividend、stockDividend、split。
 */
export function calculatePortfolio(
  trades: Trade[],
  marketPrices: Record<string, MarketPrice>,
  fxRates: Record<string, FxRate>,
  refDateIso = todayIso()
): PortfolioSummary {
  const bySymbol = new Map<string, Trade[]>();
  for (const t of trades) {
    const list = bySymbol.get(t.symbol) ?? [];
    list.push(t);
    bySymbol.set(t.symbol, list);
  }

  const holdings: HoldingSummary[] = [];
  const allCashFlows: { date: string; amount: number; label: string }[] = [];

  for (const [symbol, rawList] of bySymbol.entries()) {
    const list = [...rawList].sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return cmp;
      return (a.createdAt || '').localeCompare(b.createdAt || '');
    });

    const latestMeta = list[list.length - 1];
    const market = latestMeta.market;
    const currency: Currency = market === 'US' ? 'USD' : 'TWD';
    const fx = fxMultiplier(currency, fxRates);

    let shares = 0;
    let totalCostLocal = 0; // remaining position cost basis in market currency
    let realizedPnlLocal = 0;
    let dividendIncomeLocal = 0;
    let totalInvestedTwd = 0; // cumulative buy cash outflow for total return denominator
    const cashFlows: { date: string; amount: number; label: string }[] = [];

    for (const t of list) {
      const fee = t.fee || 0;
      const tax = t.tax || 0;

      if (t.side === 'buy') {
        const gross = t.quantity * t.price;
        const totalOut = gross + fee + tax;
        shares += t.quantity;
        totalCostLocal += totalOut;
        const outTwd = totalOut * fx;
        totalInvestedTwd += outTwd;
        cashFlows.push({
          date: t.date,
          amount: -outTwd,
          label: `買進 ${symbol} ${t.quantity} 股 @ ${t.price}`,
        });
      } else if (t.side === 'sell') {
        const sellQty = Math.min(t.quantity, shares);
        const avgCost = shares > 0 ? totalCostLocal / shares : 0;
        const costRemoved = avgCost * sellQty;
        const proceeds = t.quantity * t.price - fee - tax;
        realizedPnlLocal += proceeds - costRemoved;
        totalCostLocal = Math.max(0, totalCostLocal - costRemoved);
        shares = Math.max(0, shares - t.quantity);
        const inTwd = proceeds * fx;
        cashFlows.push({
          date: t.date,
          amount: inTwd,
          label: `賣出 ${symbol} ${t.quantity} 股 @ ${t.price}`,
        });
      } else if (t.side === 'cashDividend') {
        // price field stores total cash dividend received (before fee/tax)
        const netDiv = t.price - fee - tax;
        dividendIncomeLocal += netDiv;
        const inTwd = netDiv * fx;
        cashFlows.push({
          date: t.date,
          amount: inTwd,
          label: `現金股利 ${symbol}`,
        });
      } else if (t.side === 'stockDividend') {
        // Bonus shares increase share count while preserving total cost basis (lowering avg cost).
        shares += t.quantity;
      } else if (t.side === 'split') {
        // quantity is split ratio (e.g. 2 for 1-to-2 split, 0.5 for 2-to-1 reverse split).
        if (t.quantity > 0) {
          shares *= t.quantity;
        }
      }
    }

    const avgCost = shares > 0 ? totalCostLocal / shares : 0;
    const priceInfo = marketPrices[symbol];
    const marketPrice = priceInfo ? priceInfo.close : null;
    const priceDate = priceInfo ? priceInfo.priceDate : null;
    const priceSource = priceInfo ? priceInfo.source : null;
    const stale = shares > 0 ? isPriceStale(priceDate, refDateIso) : false;

    const effectivePrice = marketPrice ?? avgCost;
    const marketValueTwd = Math.round(shares * effectivePrice * fx);
    const totalCostTwd = totalCostLocal * fx;
    const unrealizedPnlTwd = shares > 0 ? Math.round((shares * effectivePrice - totalCostLocal) * fx) : 0;
    const realizedPnlTwd = Math.round(realizedPnlLocal * fx);
    const dividendIncomeTwd = Math.round(dividendIncomeLocal * fx);

    const netProfitTwd = unrealizedPnlTwd + realizedPnlTwd + dividendIncomeTwd;
    const totalReturnPct = totalInvestedTwd > 0 ? (netProfitTwd / totalInvestedTwd) * 100 : null;

    const xirrFlows = [...cashFlows];
    if (shares > 0 && marketValueTwd > 0) {
      xirrFlows.push({
        date: priceDate && priceDate > refDateIso ? priceDate : refDateIso,
        amount: marketValueTwd,
        label: `目前市值（${priceDate ?? '成本價'}）`,
      });
    }
    const xirrPct = calculateXirr(xirrFlows);

    allCashFlows.push(...cashFlows);

    holdings.push({
      symbol,
      name: priceInfo?.name || latestMeta.name || symbol,
      market,
      assetClass: latestMeta.assetClass,
      horizon: latestMeta.horizon ?? 'long',
      shares,
      avgCost,
      totalCost: Math.round(totalCostTwd),
      marketPrice,
      priceDate,
      priceSource,
      isStale: stale,
      marketValueTwd,
      unrealizedPnlTwd,
      realizedPnlTwd,
      dividendIncomeTwd,
      totalReturnPct,
      xirrPct,
      tradeCount: list.length,
      cashFlows: xirrFlows,
    });
  }

  holdings.sort((a, b) => b.marketValueTwd - a.marketValueTwd);

  const totalMarketValueTwd = holdings.reduce((s, h) => s + h.marketValueTwd, 0);
  const totalCostTwd = holdings.reduce((s, h) => s + h.totalCost, 0);
  const totalUnrealizedPnlTwd = holdings.reduce((s, h) => s + h.unrealizedPnlTwd, 0);
  const totalRealizedPnlTwd = holdings.reduce((s, h) => s + h.realizedPnlTwd, 0);
  const totalDividendIncomeTwd = holdings.reduce((s, h) => s + h.dividendIncomeTwd, 0);

  const totalInvestedAll = allCashFlows
    .filter((cf) => cf.amount < 0)
    .reduce((s, cf) => s + Math.abs(cf.amount), 0);

  const totalNetProfit = totalUnrealizedPnlTwd + totalRealizedPnlTwd + totalDividendIncomeTwd;
  const totalReturnPct = totalInvestedAll > 0 ? (totalNetProfit / totalInvestedAll) * 100 : null;

  const portfolioXirrFlows = [...allCashFlows];
  if (totalMarketValueTwd > 0) {
    portfolioXirrFlows.push({
      date: refDateIso,
      amount: totalMarketValueTwd,
      label: '投資組合目前總市值',
    });
  }
  const xirrPct = calculateXirr(portfolioXirrFlows);

  return {
    holdings,
    totalMarketValueTwd,
    totalCostTwd,
    totalUnrealizedPnlTwd,
    totalRealizedPnlTwd,
    totalDividendIncomeTwd,
    totalReturnPct,
    xirrPct,
    hasStalePrice: holdings.some((h) => h.shares > 0 && h.isStale),
    allCashFlows: portfolioXirrFlows,
  };
}

export interface NetWorthSummary {
  totalAssetsTwd: number;
  totalLiabilitiesTwd: number;
  netWorthTwd: number;
  byClass: Record<AssetClass, number>;
  byCurrency: Record<Currency, number>;
  byMarket: Record<'TW' | 'US' | 'nonMarket', number>;
  byHorizon: Record<Horizon, number>;
  accountBalances: Record<string, number>;
  accountValuesTwd: Record<string, number>;
}

/**
 * 整合帳戶餘額、投資組合市值與手動估值資產，計算總資產、負債、淨資產與多維度配置。
 */
export function calculateNetWorth(
  accounts: Account[],
  transactions: Transaction[],
  assets: ManualAsset[],
  portfolio: PortfolioSummary,
  fxRates: Record<string, FxRate>
): NetWorthSummary {
  const accountBalances = calculateAccountBalances(accounts, transactions);
  const accountValuesTwd: Record<string, number> = {};

  const byClass: Record<AssetClass, number> = {
    stock: 0,
    cash: 0,
    bond: 0,
    realEstate: 0,
    other: 0,
  };
  const byCurrency: Record<Currency, number> = { TWD: 0, USD: 0 };
  const byMarket: Record<'TW' | 'US' | 'nonMarket', number> = { TW: 0, US: 0, nonMarket: 0 };
  const byHorizon: Record<Horizon, number> = { short: 0, mid: 0, long: 0 };

  let totalAssetsTwd = 0;
  let totalLiabilitiesTwd = 0;

  for (const acc of accounts) {
    const rawBal = accountBalances[acc.id] ?? 0;
    const twd = convertToTwd(rawBal, acc.currency, fxRates);
    accountValuesTwd[acc.id] = twd;

    if (!acc.includeInNetWorth) continue;

    if (LIABILITY_TYPES.includes(acc.type)) {
      totalLiabilitiesTwd += Math.abs(twd);
    } else {
      totalAssetsTwd += twd;
      const cls = ACCOUNT_ASSET_CLASS_MAP[acc.type];
      byClass[cls] += twd;
      byCurrency[acc.currency] += twd;
      byMarket.nonMarket += twd;
      byHorizon[acc.horizon] += twd;
    }
  }

  // Portfolio holdings add market value directly
  for (const h of portfolio.holdings) {
    if (h.marketValueTwd <= 0) continue;
    totalAssetsTwd += h.marketValueTwd;
    byClass[h.assetClass] += h.marketValueTwd;
    const cur: Currency = h.market === 'US' ? 'USD' : 'TWD';
    byCurrency[cur] += h.marketValueTwd;
    byMarket[h.market] += h.marketValueTwd;
    byHorizon[h.horizon] += h.marketValueTwd;
  }

  // Manual non-market assets
  for (const a of assets) {
    const twd = convertToTwd(a.value, a.currency, fxRates);
    totalAssetsTwd += twd;
    byClass[a.assetClass] += twd;
    byCurrency[a.currency] += twd;
    byMarket.nonMarket += twd;
    byHorizon[a.horizon] += twd;
  }

  return {
    totalAssetsTwd,
    totalLiabilitiesTwd,
    netWorthTwd: totalAssetsTwd - totalLiabilitiesTwd,
    byClass,
    byCurrency,
    byMarket,
    byHorizon,
    accountBalances,
    accountValuesTwd,
  };
}

export interface AllocationRow {
  assetClass: AssetClass;
  label: string;
  actualTwd: number;
  actualPct: number;
  targetPct: number;
  driftPct: number; // actualPct - targetPct
  rebalanceTwd: number; // positive = 需買入, negative = 需賣出
  overThreshold: boolean;
}

/**
 * 計算資產配置偏離度與再平衡金額（僅計算金額，不推薦任何標的）。
 */
export function calculateRebalance(
  byClass: Record<AssetClass, number>,
  totalAssetsTwd: number,
  target: AllocationTarget
): AllocationRow[] {
  const threshold = target.driftThreshold ?? 5;
  return ASSET_CLASS_ORDER.map((assetClass) => {
    const actualTwd = byClass[assetClass] ?? 0;
    const targetPct = target.targets[assetClass] ?? 0;
    const actualPct = totalAssetsTwd > 0 ? (actualTwd / totalAssetsTwd) * 100 : 0;
    const driftPct = actualPct - targetPct;
    const targetTwd = (totalAssetsTwd * targetPct) / 100;
    const rebalanceTwd = Math.round(targetTwd - actualTwd);
    return {
      assetClass,
      label: ASSET_CLASS_LABELS[assetClass],
      actualTwd,
      actualPct,
      targetPct,
      driftPct,
      rebalanceTwd,
      overThreshold: Math.abs(driftPct) >= threshold,
    };
  });
}

export function buildTodaySnapshot(netWorth: NetWorthSummary, dateIso = todayIso()): Snapshot {
  return {
    date: dateIso,
    netWorth: netWorth.netWorthTwd,
    assets: netWorth.totalAssetsTwd,
    liabilities: netWorth.totalLiabilitiesTwd,
    byClass: { ...netWorth.byClass },
  };
}

export function calculateNetWorthMoM(
  currentNetWorthTwd: number,
  snapshots: Snapshot[],
  refDateIso = todayIso()
): { deltaTwd: number; deltaPct: number | null; baseDate: string | null } {
  if (snapshots.length === 0) {
    return { deltaTwd: 0, deltaPct: null, baseDate: null };
  }
  const refTime = Date.parse(`${refDateIso}T00:00:00Z`);
  const targetTime = refTime - 30 * 86_400_000;
  const sorted = [...snapshots].sort((a, b) => a.date.localeCompare(b.date));

  // Find snapshot closest to 30 days ago (but not after today)
  const candidates = sorted.filter((s) => s.date < refDateIso);
  if (candidates.length === 0) {
    return { deltaTwd: 0, deltaPct: null, baseDate: null };
  }

  let best = candidates[0];
  let bestDiff = Math.abs(Date.parse(`${best.date}T00:00:00Z`) - targetTime);
  for (const s of candidates) {
    const diff = Math.abs(Date.parse(`${s.date}T00:00:00Z`) - targetTime);
    if (diff < bestDiff) {
      best = s;
      bestDiff = diff;
    }
  }

  const deltaTwd = currentNetWorthTwd - best.netWorth;
  const deltaPct = best.netWorth !== 0 ? (deltaTwd / Math.abs(best.netWorth)) * 100 : null;
  return { deltaTwd, deltaPct, baseDate: best.date };
}
