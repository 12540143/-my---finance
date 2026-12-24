export type Currency = 'TWD' | 'USD';

export type Horizon = 'short' | 'mid' | 'long';

export type ColorScheme = 'tw' | 'intl'; // tw: 紅漲綠跌, intl: 綠漲紅跌

export type ThemeMode = 'system' | 'light' | 'dark';

export type AccountType =
  | 'cash'
  | 'checking'
  | 'savings'
  | 'foreign'
  | 'stock'
  | 'etf'
  | 'fund'
  | 'insurance'
  | 'property'
  | 'otherAsset'
  | 'creditCard'
  | 'personalLoan'
  | 'mortgage'
  | 'otherLiability';

export type AssetClass = 'cash' | 'stock' | 'bond' | 'realEstate' | 'other';

export type TransactionType = 'expense' | 'income' | 'transfer' | 'adjust';

export type CategoryKind = 'expense' | 'income';

export type TradeSide = 'buy' | 'sell' | 'cashDividend' | 'stockDividend' | 'split';

export type MarketCode = 'TW' | 'US';

export interface UserSettings {
  colorScheme: ColorScheme;
  theme: ThemeMode;
  driftThreshold: number; // percentage points, e.g. 5
  lastUsedAccountId?: string;
  onboardingDismissed?: boolean;
}

export interface UserProfile {
  displayName: string;
  baseCurrency: Currency;
  createdAt: string;
  lastActiveAt: string;
  settings: UserSettings;
}

export interface Account {
  id: string;
  name: string;
  institution: string;
  type: AccountType;
  currency: Currency;
  /** Integer smallest unit: TWD=元, USD=分 */
  openingBalance: number;
  includeInNetWorth: boolean;
  horizon: Horizon;
  archived: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  order: number;
  archived: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Integer smallest unit: TWD=元, USD=分. May be negative only when type === 'adjust'. */
  amount: number;
  currency: Currency;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  /** YYYY-MM-DD */
  date: string;
  note?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Trade {
  id: string;
  accountId: string;
  symbol: string;
  name?: string;
  market: MarketCode;
  assetClass: AssetClass;
  horizon?: Horizon;
  side: TradeSide;
  /** Shares (or split ratio for side === 'split', e.g. 2 means 1-for-2 split) */
  quantity: number;
  /** Per-share price in market currency (TWD or USD). For cashDividend, total dividend amount in TWD/USD. */
  price: number;
  fee: number;
  tax: number;
  /** YYYY-MM-DD */
  date: string;
  note?: string;
  createdAt: string;
}

export interface ManualAsset {
  id: string;
  type: 'property' | 'insurance' | 'other';
  name: string;
  /** Integer smallest unit: TWD=元, USD=分 */
  value: number;
  currency: Currency;
  assetClass: AssetClass;
  horizon: Horizon;
  valuedAt: string; // YYYY-MM-DD
  note?: string;
}

export interface AllocationTarget {
  targets: Record<AssetClass, number>; // percentages summing to 100
  driftThreshold: number;
  updatedAt: string;
}

export interface Snapshot {
  /** YYYY-MM-DD */
  date: string;
  /** TWD integer */
  netWorth: number;
  assets: number;
  liabilities: number;
  byClass: Record<AssetClass, number>;
}

export interface MarketPrice {
  symbol: string;
  name: string;
  close: number;
  priceDate: string; // YYYY-MM-DD
  market?: string;
  source: string;
  fetchedAt?: string;
}

export interface FxRate {
  pair: string; // e.g. USD_TWD
  rate: number;
  rateDate: string; // YYYY-MM-DD
  source: string;
}

export interface FormulaExplanation {
  title: string;
  valueText: string;
  formula: string;
  substitution: string;
  sources: { label: string; value: string }[];
  note?: string;
}

export interface HoldingSummary {
  symbol: string;
  name: string;
  market: MarketCode;
  assetClass: AssetClass;
  horizon: Horizon;
  shares: number;
  avgCost: number;
  totalCost: number;
  marketPrice: number | null;
  priceDate: string | null;
  priceSource: string | null;
  isStale: boolean;
  marketValueTwd: number;
  unrealizedPnlTwd: number;
  realizedPnlTwd: number;
  dividendIncomeTwd: number;
  totalReturnPct: number | null;
  xirrPct: number | null;
  tradeCount: number;
  cashFlows: { date: string; amount: number; label: string }[];
}

export interface PortfolioSummary {
  holdings: HoldingSummary[];
  totalMarketValueTwd: number;
  totalCostTwd: number;
  totalUnrealizedPnlTwd: number;
  totalRealizedPnlTwd: number;
  totalDividendIncomeTwd: number;
  totalReturnPct: number | null;
  xirrPct: number | null;
  hasStalePrice: boolean;
  allCashFlows: { date: string; amount: number; label: string }[];
}

export interface FinanceDataset {
  profile: UserProfile;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  trades: Trade[];
  assets: ManualAsset[];
  allocationTarget: AllocationTarget;
  snapshots: Snapshot[];
  marketPrices: Record<string, MarketPrice>;
  fxRates: Record<string, FxRate>;
}
