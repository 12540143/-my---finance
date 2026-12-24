import {
  AccountType,
  AllocationTarget,
  AssetClass,
  Category,
  FxRate,
  Horizon,
  TradeSide,
  UserProfile,
} from '../types/finance';

export const OFFICIAL_NOTICE_TEXT =
  '本站免費、無廣告、不碰金流，不會主動聯繫您要求匯款或提供銀行／券商密碼。';

export const LIABILITY_TYPES: AccountType[] = [
  'creditCard',
  'personalLoan',
  'mortgage',
  'otherLiability',
];

export const INVESTMENT_ACCOUNT_TYPES: AccountType[] = ['stock', 'etf', 'fund'];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: '現金',
  checking: '活存',
  savings: '定存',
  foreign: '外幣存款',
  stock: '股票',
  etf: 'ETF',
  fund: '基金',
  insurance: '儲蓄型保險',
  property: '不動產',
  otherAsset: '其他資產',
  creditCard: '信用卡',
  personalLoan: '信用貸款',
  mortgage: '房貸',
  otherLiability: '其他負債',
};

export const ACCOUNT_GROUP_MAP: Record<AccountType, 'cash' | 'investment' | 'otherAsset' | 'liability'> = {
  cash: 'cash',
  checking: 'cash',
  savings: 'cash',
  foreign: 'cash',
  stock: 'investment',
  etf: 'investment',
  fund: 'investment',
  insurance: 'otherAsset',
  property: 'otherAsset',
  otherAsset: 'otherAsset',
  creditCard: 'liability',
  personalLoan: 'liability',
  mortgage: 'liability',
  otherLiability: 'liability',
};

export const ACCOUNT_GROUP_LABELS: Record<'cash' | 'investment' | 'otherAsset' | 'liability', string> = {
  cash: '現金與存款',
  investment: '投資帳戶',
  otherAsset: '其他資產',
  liability: '負債',
};

export const ACCOUNT_ASSET_CLASS_MAP: Record<AccountType, AssetClass> = {
  cash: 'cash',
  checking: 'cash',
  savings: 'cash',
  foreign: 'cash',
  stock: 'stock',
  etf: 'stock',
  fund: 'bond',
  insurance: 'other',
  property: 'realEstate',
  otherAsset: 'other',
  creditCard: 'cash',
  personalLoan: 'cash',
  mortgage: 'realEstate',
  otherLiability: 'other',
};

export const ASSET_CLASS_LABELS: Record<AssetClass, string> = {
  stock: '股票 / ETF',
  cash: '現金 / 存款',
  bond: '債券 / 基金',
  realEstate: '不動產',
  other: '其他資產',
};

export const ASSET_CLASS_ORDER: AssetClass[] = ['stock', 'cash', 'bond', 'realEstate', 'other'];

export const ASSET_CLASS_COLORS: Record<AssetClass, string> = {
  stock: '#0f766e',
  cash: '#3b82f6',
  bond: '#8b5cf6',
  realEstate: '#f59e0b',
  other: '#64748b',
};

export const HORIZON_LABELS: Record<Horizon, string> = {
  short: '短期（1 年內）',
  mid: '中期（1–5 年）',
  long: '長期（5 年以上）',
};

export const TRADE_SIDE_LABELS: Record<TradeSide, string> = {
  buy: '買進',
  sell: '賣出',
  cashDividend: '現金股利',
  stockDividend: '股票股利',
  split: '分割／合併',
};

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'exp-food', name: '飲食', kind: 'expense', icon: 'utensils', order: 1, archived: false },
  { id: 'exp-transport', name: '交通', kind: 'expense', icon: 'bus', order: 2, archived: false },
  { id: 'exp-housing', name: '居住', kind: 'expense', icon: 'home', order: 3, archived: false },
  { id: 'exp-daily', name: '日用', kind: 'expense', icon: 'shopping-bag', order: 4, archived: false },
  { id: 'exp-fun', name: '娛樂', kind: 'expense', icon: 'gamepad-2', order: 5, archived: false },
  { id: 'exp-medical', name: '醫療', kind: 'expense', icon: 'heart-pulse', order: 6, archived: false },
  { id: 'exp-edu', name: '教育', kind: 'expense', icon: 'graduation-cap', order: 7, archived: false },
  { id: 'exp-ins', name: '保險', kind: 'expense', icon: 'shield', order: 8, archived: false },
  { id: 'exp-other', name: '其他', kind: 'expense', icon: 'tag', order: 9, archived: false },
  { id: 'inc-salary', name: '薪資', kind: 'income', icon: 'briefcase', order: 1, archived: false },
  { id: 'inc-bonus', name: '獎金', kind: 'income', icon: 'gift', order: 2, archived: false },
  { id: 'inc-invest', name: '投資收益', kind: 'income', icon: 'trending-up', order: 3, archived: false },
  { id: 'inc-other', name: '其他', kind: 'income', icon: 'plus-circle', order: 4, archived: false },
];

export const DEFAULT_ALLOCATION_TARGET: AllocationTarget = {
  targets: {
    stock: 60,
    cash: 20,
    bond: 20,
    realEstate: 0,
    other: 0,
  },
  driftThreshold: 5,
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_FX_RATES: Record<string, FxRate> = {
  USD_TWD: {
    pair: 'USD_TWD',
    rate: 32.0,
    rateDate: '2026-12-23',
    source: '預設參考匯率（請於設定或排程更新）',
  },
};

export function createDefaultProfile(displayName = '使用者'): UserProfile {
  const now = new Date().toISOString();
  return {
    displayName,
    baseCurrency: 'TWD',
    createdAt: now,
    lastActiveAt: now,
    settings: {
      colorScheme: 'tw',
      theme: 'system',
      driftThreshold: 5,
      onboardingDismissed: false,
    },
  };
}
