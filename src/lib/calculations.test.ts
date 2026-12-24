import { describe, expect, it } from 'vitest';
import {
  calculateAccountBalances,
  calculateMonthlyReport,
  calculateNetWorth,
  calculatePortfolio,
  calculateRebalance,
  calculateXirr,
  isPriceStale,
} from './calculations';
import { Account, AllocationTarget, FxRate, MarketPrice, Trade, Transaction } from '../types/finance';

const fxRates: Record<string, FxRate> = {
  USD_TWD: { pair: 'USD_TWD', rate: 32, rateDate: '2026-12-23', source: 'test' },
};

const baseAccounts: Account[] = [
  {
    id: 'acc-bank',
    name: '薪轉戶',
    institution: '玉山銀行',
    type: 'checking',
    currency: 'TWD',
    openingBalance: 100_000,
    includeInNetWorth: true,
    horizon: 'short',
    archived: false,
    createdAt: '2026-01-01',
  },
  {
    id: 'acc-cash',
    name: '錢包',
    institution: '現金',
    type: 'cash',
    currency: 'TWD',
    openingBalance: 5_000,
    includeInNetWorth: true,
    horizon: 'short',
    archived: false,
    createdAt: '2026-01-01',
  },
  {
    id: 'acc-card',
    name: '信用卡',
    institution: '國泰世華',
    type: 'creditCard',
    currency: 'TWD',
    openingBalance: 10_000,
    includeInNetWorth: true,
    horizon: 'short',
    archived: false,
    createdAt: '2026-01-01',
  },
];

describe('calculateAccountBalances & Monthly Report', () => {
  it('excludes transfers and balance adjustments from monthly income/expense', () => {
    const txs: Transaction[] = [
      {
        id: '1',
        type: 'income',
        amount: 50_000,
        currency: 'TWD',
        accountId: 'acc-bank',
        categoryId: 'inc-salary',
        date: '2026-12-05',
        createdAt: '2026-12-05',
        updatedAt: '2026-12-05',
      },
      {
        id: '2',
        type: 'expense',
        amount: 1_200,
        currency: 'TWD',
        accountId: 'acc-cash',
        categoryId: 'exp-food',
        date: '2026-12-06',
        createdAt: '2026-12-06',
        updatedAt: '2026-12-06',
      },
      {
        id: '3',
        type: 'transfer',
        amount: 10_000,
        currency: 'TWD',
        accountId: 'acc-bank',
        toAccountId: 'acc-cash',
        date: '2026-12-07',
        createdAt: '2026-12-07',
        updatedAt: '2026-12-07',
      },
      {
        id: '4',
        type: 'adjust',
        amount: -200,
        currency: 'TWD',
        accountId: 'acc-cash',
        date: '2026-12-08',
        createdAt: '2026-12-08',
        updatedAt: '2026-12-08',
      },
    ];

    const bal = calculateAccountBalances(baseAccounts, txs);
    expect(bal['acc-bank']).toBe(140_000); // 100k + 50k - 10k
    expect(bal['acc-cash']).toBe(13_600); // 5k - 1.2k + 10k - 200

    const report = calculateMonthlyReport(txs, '2026-12', fxRates);
    expect(report.incomeTwd).toBe(50_000);
    expect(report.expenseTwd).toBe(1_200);
    expect(report.netTwd).toBe(48_800);
  });
});

describe('calculatePortfolio — 10 hand-verified cases (PRD F5 acceptance)', () => {
  it('Case 1: single buy with fee, unrealized gain', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: '0050', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 1000, price: 150, fee: 213, tax: 0, date: '2025-01-02', createdAt: '1' },
    ];
    const prices: Record<string, MarketPrice> = {
      '0050': { symbol: '0050', name: '元大台灣50', close: 180, priceDate: '2026-01-02', source: 'TWSE' },
    };
    const p = calculatePortfolio(trades, prices, fxRates, '2026-01-02');
    const h = p.holdings[0];
    expect(h.shares).toBe(1000);
    expect(h.totalCost).toBe(150_213);
    expect(h.marketValueTwd).toBe(180_000);
    expect(h.unrealizedPnlTwd).toBe(29_787);
    expect(h.totalReturnPct).toBeCloseTo((29_787 / 150_213) * 100, 2);
  });

  it('Case 2: two buys averaged cost', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: '0050', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 1000, price: 100, fee: 0, tax: 0, date: '2025-01-01', createdAt: '1' },
      { id: 't2', accountId: 'b', symbol: '0050', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 1000, price: 140, fee: 0, tax: 0, date: '2025-06-01', createdAt: '2' },
    ];
    const prices: Record<string, MarketPrice> = {
      '0050': { symbol: '0050', name: '元大台灣50', close: 150, priceDate: '2026-01-01', source: 'TWSE' },
    };
    const p = calculatePortfolio(trades, prices, fxRates, '2026-01-01');
    const h = p.holdings[0];
    expect(h.avgCost).toBe(120);
    expect(h.unrealizedPnlTwd).toBe(60_000);
  });

  it('Case 3: partial sell realizes P&L with fee & tax', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: '2330', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 1000, price: 600, fee: 0, tax: 0, date: '2025-01-01', createdAt: '1' },
      { id: 't2', accountId: 'b', symbol: '2330', market: 'TW', assetClass: 'stock', side: 'sell', quantity: 400, price: 800, fee: 456, tax: 960, date: '2025-07-01', createdAt: '2' },
    ];
    const prices: Record<string, MarketPrice> = {
      '2330': { symbol: '2330', name: '台積電', close: 900, priceDate: '2026-01-01', source: 'TWSE' },
    };
    const p = calculatePortfolio(trades, prices, fxRates, '2026-01-01');
    const h = p.holdings[0];
    expect(h.shares).toBe(600);
    expect(h.realizedPnlTwd).toBe(320_000 - 456 - 960 - 240_000); // 78,584
    expect(h.unrealizedPnlTwd).toBe(600 * (900 - 600)); // 180,000
  });

  it('Case 4: full exit preserves realized profit and zero remaining shares', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: '0056', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 1000, price: 30, fee: 0, tax: 0, date: '2025-01-01', createdAt: '1' },
      { id: 't2', accountId: 'b', symbol: '0056', market: 'TW', assetClass: 'stock', side: 'sell', quantity: 1000, price: 36, fee: 0, tax: 0, date: '2026-01-01', createdAt: '2' },
    ];
    const p = calculatePortfolio(trades, {}, fxRates, '2026-01-01');
    const h = p.holdings[0];
    expect(h.shares).toBe(0);
    expect(h.marketValueTwd).toBe(0);
    expect(h.realizedPnlTwd).toBe(6_000);
    expect(h.totalReturnPct).toBeCloseTo(20, 2);
    expect(h.xirrPct).toBeCloseTo(20, 2);
  });

  it('Case 5: cash dividend increases total return & XIRR', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: '00878', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 1000, price: 20, fee: 0, tax: 0, date: '2025-01-01', createdAt: '1' },
      { id: 't2', accountId: 'b', symbol: '00878', market: 'TW', assetClass: 'stock', side: 'cashDividend', quantity: 1, price: 2_000, fee: 10, tax: 0, date: '2025-07-01', createdAt: '2' },
    ];
    const prices: Record<string, MarketPrice> = {
      '00878': { symbol: '00878', name: '國泰永續高股息', close: 20, priceDate: '2026-01-01', source: 'TWSE' },
    };
    const p = calculatePortfolio(trades, prices, fxRates, '2026-01-01');
    const h = p.holdings[0];
    expect(h.dividendIncomeTwd).toBe(1_990);
    expect(h.unrealizedPnlTwd).toBe(0);
    expect(h.totalReturnPct).toBeCloseTo(9.95, 2);
    expect(h.xirrPct!).toBeGreaterThan(10.0); // reinvestment effect of mid-year dividend
  });

  it('Case 6: stock dividend reduces average cost without adding cost basis', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: '2884', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 1000, price: 25, fee: 0, tax: 0, date: '2025-01-01', createdAt: '1' },
      { id: 't2', accountId: 'b', symbol: '2884', market: 'TW', assetClass: 'stock', side: 'stockDividend', quantity: 250, price: 0, fee: 0, tax: 0, date: '2025-08-01', createdAt: '2' },
    ];
    const prices: Record<string, MarketPrice> = {
      '2884': { symbol: '2884', name: '玉山金', close: 24, priceDate: '2026-01-01', source: 'TWSE' },
    };
    const p = calculatePortfolio(trades, prices, fxRates, '2026-01-01');
    const h = p.holdings[0];
    expect(h.shares).toBe(1250);
    expect(h.avgCost).toBe(20);
    expect(h.marketValueTwd).toBe(30_000);
    expect(h.unrealizedPnlTwd).toBe(5_000);
  });

  it('Case 7: 1-for-4 stock split preserves total cost & updates share count', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: '0050', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 100, price: 200, fee: 0, tax: 0, date: '2025-01-01', createdAt: '1' },
      { id: 't2', accountId: 'b', symbol: '0050', market: 'TW', assetClass: 'stock', side: 'split', quantity: 4, price: 0, fee: 0, tax: 0, date: '2025-06-01', createdAt: '2' },
    ];
    const prices: Record<string, MarketPrice> = {
      '0050': { symbol: '0050', name: '元大台灣50', close: 55, priceDate: '2026-01-01', source: 'TWSE' },
    };
    const p = calculatePortfolio(trades, prices, fxRates, '2026-01-01');
    const h = p.holdings[0];
    expect(h.shares).toBe(400);
    expect(h.avgCost).toBe(50);
    expect(h.unrealizedPnlTwd).toBe(2_000);
    expect(h.totalReturnPct).toBeCloseTo(10, 2);
  });

  it('Case 8: loss scenario yields negative total return and negative XIRR', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: '1234', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 1000, price: 100, fee: 0, tax: 0, date: '2025-01-01', createdAt: '1' },
    ];
    const prices: Record<string, MarketPrice> = {
      '1234': { symbol: '1234', name: '測試股', close: 80, priceDate: '2026-01-01', source: 'TWSE' },
    };
    const p = calculatePortfolio(trades, prices, fxRates, '2026-01-01');
    expect(p.holdings[0].totalReturnPct).toBeCloseTo(-20, 2);
    expect(p.holdings[0].xirrPct).toBeCloseTo(-20, 2);
  });

  it('Case 9: XIRR handles multiple cash flows accurately (< 0.01pp error)', () => {
    // -10,000 on 2024-01-01, -10,000 on 2025-01-01, +23,100 on 2026-01-01 -> exact 10% for 365-day years
    // Note: 2024 is leap year (366 days), so compute expected directly via simple check
    const r = calculateXirr([
      { date: '2023-01-01', amount: -10_000 },
      { date: '2024-01-01', amount: -10_000 },
      { date: '2025-01-01', amount: 23_100 }, // 10000*(1.1^2) + 10000*1.1 = 23100 (approx due to leap day)
    ]);
    expect(r).not.toBeNull();
    expect(r!).toBeCloseTo(9.99, 1);

    // Exact non-leap 2-year compounding: 2025-01-01 -> 2027-01-01 (730 days)
    const exact = calculateXirr([
      { date: '2025-01-01', amount: -100_000 },
      { date: '2027-01-01', amount: 121_000 },
    ]);
    expect(exact).toBeCloseTo(10.0, 2);
  });

  it('Case 10: USD stock converted with FX rate', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: 'VOO', market: 'US', assetClass: 'stock', side: 'buy', quantity: 10, price: 500, fee: 0, tax: 0, date: '2025-01-01', createdAt: '1' },
    ];
    const prices: Record<string, MarketPrice> = {
      VOO: { symbol: 'VOO', name: 'Vanguard S&P 500', close: 550, priceDate: '2026-01-01', source: 'Test' },
    };
    const p = calculatePortfolio(trades, prices, fxRates, '2026-01-01');
    const h = p.holdings[0];
    expect(h.marketValueTwd).toBe(176_000); // 10 * 550 * 32
    expect(h.totalCost).toBe(160_000); // 10 * 500 * 32
    expect(h.unrealizedPnlTwd).toBe(16_000);
    expect(h.totalReturnPct).toBeCloseTo(10.0, 2);
  });
});

describe('calculateNetWorth & Rebalance & Staleness', () => {
  it('computes net worth and rebalancing amounts correctly', () => {
    const trades: Trade[] = [
      { id: 't1', accountId: 'b', symbol: '0050', market: 'TW', assetClass: 'stock', side: 'buy', quantity: 1000, price: 150, fee: 0, tax: 0, date: '2026-01-01', createdAt: '1' },
    ];
    const prices: Record<string, MarketPrice> = {
      '0050': { symbol: '0050', name: '元大台灣50', close: 200, priceDate: '2026-12-23', source: 'TWSE' },
    };
    const portfolio = calculatePortfolio(trades, prices, fxRates, '2026-12-24');
    const nw = calculateNetWorth(baseAccounts, [], [], portfolio, fxRates);
    // Assets: 100k + 5k + 200k = 305k, Liabilities: 10k, Net worth: 295k
    expect(nw.totalAssetsTwd).toBe(305_000);
    expect(nw.totalLiabilitiesTwd).toBe(10_000);
    expect(nw.netWorthTwd).toBe(295_000);

    const target: AllocationTarget = {
      targets: { stock: 60, cash: 40, bond: 0, realEstate: 0, other: 0 },
      driftThreshold: 5,
      updatedAt: '2026-12-24',
    };
    const rows = calculateRebalance(nw.byClass, nw.totalAssetsTwd, target);
    const stockRow = rows.find((r) => r.assetClass === 'stock')!;
    const cashRow = rows.find((r) => r.assetClass === 'cash')!;
    expect(stockRow.overThreshold).toBe(true);
    expect(stockRow.rebalanceTwd + cashRow.rebalanceTwd).toBe(0);
  });

  it('flags prices older than 1 trading day as stale', () => {
    // 2026-12-24 (Thu) vs 2026-12-23 (Wed) -> 1 trading day, fresh
    expect(isPriceStale('2026-12-23', '2026-12-24')).toBe(false);
    // 2026-12-24 (Thu) vs 2026-12-21 (Mon) -> 3 trading days, stale
    expect(isPriceStale('2026-12-21', '2026-12-24')).toBe(true);
    // Weekend: 2026-12-21 (Mon) vs 2026-12-18 (Fri) -> 1 trading day, fresh
    expect(isPriceStale('2026-12-18', '2026-12-21')).toBe(false);
  });
});
