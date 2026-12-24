import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Account,
  AllocationTarget,
  Category,
  FinanceDataset,
  FxRate,
  ManualAsset,
  MarketPrice,
  Snapshot,
  Trade,
  Transaction,
  UserProfile,
} from '../types/finance';
import {
  DEFAULT_ALLOCATION_TARGET,
  DEFAULT_CATEGORIES,
  DEFAULT_FX_RATES,
  createDefaultProfile,
} from './constants';
import { db } from './firebase';

const DEMO_STORAGE_KEY = 'wealthnote_demo_dataset_v1';

export function loadDemoDataset(): FinanceDataset | null {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as FinanceDataset;
  } catch {
    return null;
  }
}

export function saveDemoDataset(dataset: FinanceDataset): void {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(dataset));
}

export function clearDemoDataset(): void {
  localStorage.removeItem(DEMO_STORAGE_KEY);
}

/**
 * 讀取登入使用者在 Firestore 的完整資料集。
 * 首次登入時會自動建立預設 profile 與預設分類。
 */
export async function fetchUserDataset(uid: string, displayName?: string | null): Promise<FinanceDataset> {
  const userRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userRef);

  let profile: UserProfile;
  let isFirstTime = false;

  if (userSnap.exists()) {
    const data = userSnap.data() as Partial<UserProfile>;
    const defaults = createDefaultProfile(displayName || data.displayName || '使用者');
    profile = {
      ...defaults,
      ...data,
      lastActiveAt: new Date().toISOString(),
      settings: {
        ...defaults.settings,
        ...(data.settings ?? {}),
      },
    };
    await setDoc(userRef, { lastActiveAt: profile.lastActiveAt }, { merge: true });
  } else {
    isFirstTime = true;
    profile = createDefaultProfile(displayName || '使用者');
    await setDoc(userRef, profile);
  }

  const [
    accountsSnap,
    categoriesSnap,
    txSnap,
    tradesSnap,
    assetsSnap,
    allocSnap,
    snapshotsSnap,
    pricesSnap,
    fxSnap,
  ] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'accounts')),
    getDocs(collection(db, 'users', uid, 'categories')),
    getDocs(collection(db, 'users', uid, 'transactions')),
    getDocs(collection(db, 'users', uid, 'trades')),
    getDocs(collection(db, 'users', uid, 'assets')),
    getDoc(doc(db, 'users', uid, 'allocationTargets', 'default')),
    getDocs(collection(db, 'users', uid, 'snapshots')),
    getDocs(collection(db, 'marketPrices')).catch(() => null),
    getDocs(collection(db, 'fxRates')).catch(() => null),
  ]);

  let categories: Category[] = categoriesSnap.docs.map((d) => ({
    ...(d.data() as Omit<Category, 'id'>),
    id: d.id,
  }));

  if (isFirstTime || categories.length === 0) {
    const batch = writeBatch(db);
    for (const c of DEFAULT_CATEGORIES) {
      batch.set(doc(db, 'users', uid, 'categories', c.id), c);
    }
    await batch.commit();
    categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  }

  const accounts: Account[] = accountsSnap.docs.map((d) => ({
    ...(d.data() as Omit<Account, 'id'>),
    id: d.id,
  }));

  const transactions: Transaction[] = txSnap.docs
    .map((d) => ({ ...(d.data() as Omit<Transaction, 'id'>), id: d.id }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const trades: Trade[] = tradesSnap.docs
    .map((d) => ({ ...(d.data() as Omit<Trade, 'id'>), id: d.id }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const assets: ManualAsset[] = assetsSnap.docs.map((d) => ({
    ...(d.data() as Omit<ManualAsset, 'id'>),
    id: d.id,
  }));

  const allocationTarget: AllocationTarget = allocSnap.exists()
    ? (allocSnap.data() as AllocationTarget)
    : DEFAULT_ALLOCATION_TARGET;

  const snapshots: Snapshot[] = snapshotsSnap.docs
    .map((d) => ({ ...(d.data() as Omit<Snapshot, 'date'>), date: d.id }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const marketPrices: Record<string, MarketPrice> = {};
  if (pricesSnap) {
    for (const d of pricesSnap.docs) {
      marketPrices[d.id] = { ...(d.data() as MarketPrice), symbol: d.id };
    }
  }

  const fxRates: Record<string, FxRate> = { ...DEFAULT_FX_RATES };
  if (fxSnap) {
    for (const d of fxSnap.docs) {
      fxRates[d.id] = { ...(d.data() as FxRate), pair: d.id };
    }
  }

  return {
    profile,
    accounts,
    categories,
    transactions,
    trades,
    assets,
    allocationTarget,
    snapshots,
    marketPrices,
    fxRates,
  };
}

export async function saveProfileDoc(uid: string, profile: UserProfile): Promise<void> {
  await setDoc(doc(db, 'users', uid), profile, { merge: true });
}

export async function saveCollectionDoc<T extends { id: string }>(
  uid: string,
  col: 'accounts' | 'categories' | 'transactions' | 'trades' | 'assets',
  item: T
): Promise<void> {
  const { id, ...rest } = item;
  await setDoc(doc(db, 'users', uid, col, id), rest, { merge: true });
}

export async function removeCollectionDoc(
  uid: string,
  col: 'accounts' | 'categories' | 'transactions' | 'trades' | 'assets',
  id: string
): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, col, id));
}

export async function saveAllocationTargetDoc(
  uid: string,
  target: AllocationTarget
): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'allocationTargets', 'default'), target);
}

export async function saveSnapshotDoc(uid: string, snapshot: Snapshot): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'snapshots', snapshot.date), snapshot);
}

/**
 * 刪除該使用者的所有 Firestore 子集合與個人文件（PRD N6 一鍵刪除帳號與資料）。
 */
export async function deleteAllUserData(uid: string): Promise<void> {
  const subCols = [
    'accounts',
    'categories',
    'transactions',
    'trades',
    'assets',
    'allocationTargets',
    'budgets',
    'goals',
    'snapshots',
  ];
  for (const col of subCols) {
    const snap = await getDocs(collection(db, 'users', uid, col));
    if (snap.empty) continue;
    const chunkSize = 400;
    for (let i = 0; i < snap.docs.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const d of snap.docs.slice(i, i + chunkSize)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
  }
  await deleteDoc(doc(db, 'users', uid));
}

/**
 * 匯出 JSON / CSV（PRD N6 資料可攜性）。
 */
export function exportDatasetJson(dataset: FinanceDataset): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'WealthNote',
      ...dataset,
    },
    null,
    2
  );
}

export function exportTransactionsCsv(dataset: FinanceDataset): string {
  const accMap = new Map(dataset.accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(dataset.categories.map((c) => [c.id, c.name]));
  const header = ['日期', '類型', '金額(最小單位)', '幣別', '帳戶', '轉入帳戶', '分類', '備註'];
  const rows = dataset.transactions.map((t) => [
    t.date,
    t.type,
    String(t.amount),
    t.currency,
    accMap.get(t.accountId) ?? t.accountId,
    t.toAccountId ? accMap.get(t.toAccountId) ?? t.toAccountId : '',
    t.categoryId ? catMap.get(t.categoryId) ?? t.categoryId : '',
    `"${(t.note ?? '').replace(/"/g, '""')}"`,
  ]);
  return '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
