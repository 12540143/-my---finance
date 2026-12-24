import React, { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Account,
  AllocationTarget,
  Category,
  FinanceDataset,
  ManualAsset,
  Trade,
  Transaction,
  UserSettings,
} from '../types/finance';
import {
  buildTodaySnapshot,
  calculateMonthlyReport,
  calculateNetWorth,
  calculateNetWorthMoM,
  calculatePortfolio,
  calculateRebalance,
  MonthlyReport,
  NetWorthSummary,
  AllocationRow,
} from '../lib/calculations';
import {
  fetchUserDataset,
  loadDemoDataset,
  removeCollectionDoc,
  saveAllocationTargetDoc,
  saveCollectionDoc,
  saveDemoDataset,
  saveProfileDoc,
  saveSnapshotDoc,
} from '../lib/dataService';
import { createDemoDataset } from '../lib/demoData';
import { currentMonthKey, todayIso } from '../lib/format';
import { useAuth } from './useAuth';
import { PortfolioSummary } from '../types/finance';

interface FinanceContextValue {
  dataset: FinanceDataset;
  isLoading: boolean;
  error: string | null;
  portfolio: PortfolioSummary;
  netWorth: NetWorthSummary;
  netWorthMoM: { deltaTwd: number; deltaPct: number | null; baseDate: string | null };
  currentMonthReport: MonthlyReport;
  allocationRows: AllocationRow[];
  upsertAccount: (acc: Account) => Promise<void>;
  deleteAccountItem: (id: string) => Promise<void>;
  upsertCategory: (cat: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  upsertTransaction: (tx: Transaction) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  upsertTrade: (trade: Trade) => Promise<void>;
  deleteTrade: (id: string) => Promise<void>;
  upsertAsset: (asset: ManualAsset) => Promise<void>;
  deleteAsset: (id: string) => Promise<void>;
  updateAllocationTarget: (target: AllocationTarget) => Promise<void>;
  updateSettings: (partial: Partial<UserSettings>) => Promise<void>;
  resetDemoData: () => void;
  refreshData: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const { user, isDemo } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = useMemo(
    () => ['financeDataset', isDemo ? 'demo' : user?.uid ?? 'none'],
    [isDemo, user?.uid]
  );

  const { data, isLoading, error } = useQuery<FinanceDataset>({
    queryKey,
    enabled: isDemo || Boolean(user),
    staleTime: 60_000,
    queryFn: async () => {
      if (isDemo) {
        const existing = loadDemoDataset();
        if (existing) return existing;
        const fresh = createDemoDataset();
        saveDemoDataset(fresh);
        return fresh;
      }
      return fetchUserDataset(user!.uid, user!.displayName);
    },
  });

  const fallbackDataset = useMemo(() => createDemoDataset(), []);
  const dataset = data ?? fallbackDataset;

  const commit = useCallback(
    (updater: (prev: FinanceDataset) => FinanceDataset) => {
      queryClient.setQueryData<FinanceDataset>(queryKey, (prev) => {
        const base = prev ?? dataset;
        const next = updater(base);
        if (isDemo) saveDemoDataset(next);
        return next;
      });
    },
    [queryClient, queryKey, dataset, isDemo]
  );

  const today = todayIso();
  const portfolio = useMemo(
    () => calculatePortfolio(dataset.trades, dataset.marketPrices, dataset.fxRates, today),
    [dataset.trades, dataset.marketPrices, dataset.fxRates, today]
  );

  const netWorth = useMemo(
    () =>
      calculateNetWorth(
        dataset.accounts,
        dataset.transactions,
        dataset.assets,
        portfolio,
        dataset.fxRates
      ),
    [dataset.accounts, dataset.transactions, dataset.assets, portfolio, dataset.fxRates]
  );

  const netWorthMoM = useMemo(
    () => calculateNetWorthMoM(netWorth.netWorthTwd, dataset.snapshots, today),
    [netWorth.netWorthTwd, dataset.snapshots, today]
  );

  const currentMonthReport = useMemo(
    () => calculateMonthlyReport(dataset.transactions, currentMonthKey(today), dataset.fxRates),
    [dataset.transactions, today, dataset.fxRates]
  );

  const allocationRows = useMemo(
    () => calculateRebalance(netWorth.byClass, netWorth.totalAssetsTwd, dataset.allocationTarget),
    [netWorth.byClass, netWorth.totalAssetsTwd, dataset.allocationTarget]
  );

  // Sync theme mode with <html> class
  useEffect(() => {
    const mode = dataset.profile.settings.theme;
    const root = document.documentElement;
    const apply = (dark: boolean) => {
      root.classList.toggle('dark', dark);
    };
    if (mode === 'dark') {
      apply(true);
      return;
    }
    if (mode === 'light') {
      apply(false);
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    apply(mq.matches);
    const handler = (e: MediaQueryListEvent) => apply(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [dataset.profile.settings.theme]);

  // PRD F2: 每日產生一筆淨值快照（當日首次開啟或淨值更新時寫入）
  useEffect(() => {
    if (!data || isLoading) return;
    const snap = buildTodaySnapshot(netWorth, today);
    const existing = data.snapshots.find((s) => s.date === today);
    if (
      existing &&
      existing.netWorth === snap.netWorth &&
      existing.assets === snap.assets &&
      existing.liabilities === snap.liabilities
    ) {
      return;
    }
    const timer = setTimeout(() => {
      commit((prev) => {
        const others = prev.snapshots.filter((s) => s.date !== today);
        return {
          ...prev,
          snapshots: [...others, snap].sort((a, b) => a.date.localeCompare(b.date)),
        };
      });
      if (!isDemo && user) {
        saveSnapshotDoc(user.uid, snap).catch(console.error);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [data, isLoading, netWorth, today, commit, isDemo, user]);

  const upsertAccount = useCallback(
    async (acc: Account) => {
      commit((prev) => {
        const exists = prev.accounts.some((a) => a.id === acc.id);
        return {
          ...prev,
          accounts: exists
            ? prev.accounts.map((a) => (a.id === acc.id ? acc : a))
            : [...prev.accounts, acc],
        };
      });
      if (!isDemo && user) await saveCollectionDoc(user.uid, 'accounts', acc);
    },
    [commit, isDemo, user]
  );

  const deleteAccountItem = useCallback(
    async (id: string) => {
      commit((prev) => ({ ...prev, accounts: prev.accounts.filter((a) => a.id !== id) }));
      if (!isDemo && user) await removeCollectionDoc(user.uid, 'accounts', id);
    },
    [commit, isDemo, user]
  );

  const upsertCategory = useCallback(
    async (cat: Category) => {
      commit((prev) => {
        const exists = prev.categories.some((c) => c.id === cat.id);
        return {
          ...prev,
          categories: exists
            ? prev.categories.map((c) => (c.id === cat.id ? cat : c))
            : [...prev.categories, cat],
        };
      });
      if (!isDemo && user) await saveCollectionDoc(user.uid, 'categories', cat);
    },
    [commit, isDemo, user]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      commit((prev) => ({ ...prev, categories: prev.categories.filter((c) => c.id !== id) }));
      if (!isDemo && user) await removeCollectionDoc(user.uid, 'categories', id);
    },
    [commit, isDemo, user]
  );

  const upsertTransaction = useCallback(
    async (tx: Transaction) => {
      commit((prev) => {
        const exists = prev.transactions.some((t) => t.id === tx.id);
        const list = exists
          ? prev.transactions.map((t) => (t.id === tx.id ? tx : t))
          : [tx, ...prev.transactions];
        list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
        return {
          ...prev,
          transactions: list,
          profile: {
            ...prev.profile,
            settings: {
              ...prev.profile.settings,
              lastUsedAccountId: tx.accountId,
            },
          },
        };
      });
      if (!isDemo && user) {
        await saveCollectionDoc(user.uid, 'transactions', tx);
      }
    },
    [commit, isDemo, user]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      commit((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      if (!isDemo && user) await removeCollectionDoc(user.uid, 'transactions', id);
    },
    [commit, isDemo, user]
  );

  const upsertTrade = useCallback(
    async (trade: Trade) => {
      commit((prev) => {
        const exists = prev.trades.some((t) => t.id === trade.id);
        const list = exists
          ? prev.trades.map((t) => (t.id === trade.id ? trade : t))
          : [trade, ...prev.trades];
        list.sort((a, b) => b.date.localeCompare(a.date));
        return { ...prev, trades: list };
      });
      if (!isDemo && user) await saveCollectionDoc(user.uid, 'trades', trade);
    },
    [commit, isDemo, user]
  );

  const deleteTrade = useCallback(
    async (id: string) => {
      commit((prev) => ({ ...prev, trades: prev.trades.filter((t) => t.id !== id) }));
      if (!isDemo && user) await removeCollectionDoc(user.uid, 'trades', id);
    },
    [commit, isDemo, user]
  );

  const upsertAsset = useCallback(
    async (asset: ManualAsset) => {
      commit((prev) => {
        const exists = prev.assets.some((a) => a.id === asset.id);
        return {
          ...prev,
          assets: exists
            ? prev.assets.map((a) => (a.id === asset.id ? asset : a))
            : [...prev.assets, asset],
        };
      });
      if (!isDemo && user) await saveCollectionDoc(user.uid, 'assets', asset);
    },
    [commit, isDemo, user]
  );

  const deleteAsset = useCallback(
    async (id: string) => {
      commit((prev) => ({ ...prev, assets: prev.assets.filter((a) => a.id !== id) }));
      if (!isDemo && user) await removeCollectionDoc(user.uid, 'assets', id);
    },
    [commit, isDemo, user]
  );

  const updateAllocationTarget = useCallback(
    async (target: AllocationTarget) => {
      commit((prev) => ({
        ...prev,
        allocationTarget: target,
        profile: {
          ...prev.profile,
          settings: { ...prev.profile.settings, driftThreshold: target.driftThreshold },
        },
      }));
      if (!isDemo && user) await saveAllocationTargetDoc(user.uid, target);
    },
    [commit, isDemo, user]
  );

  const updateSettings = useCallback(
    async (partial: Partial<UserSettings>) => {
      let nextProfile = dataset.profile;
      commit((prev) => {
        nextProfile = {
          ...prev.profile,
          settings: { ...prev.profile.settings, ...partial },
        };
        return { ...prev, profile: nextProfile };
      });
      if (!isDemo && user) await saveProfileDoc(user.uid, nextProfile);
    },
    [commit, dataset.profile, isDemo, user]
  );

  const resetDemoData = useCallback(() => {
    if (!isDemo) return;
    const fresh = createDemoDataset();
    saveDemoDataset(fresh);
    queryClient.setQueryData(queryKey, fresh);
  }, [isDemo, queryClient, queryKey]);

  const refreshData = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey });
  }, [queryClient, queryKey]);

  return (
    <FinanceContext.Provider
      value={{
        dataset,
        isLoading: (isDemo || Boolean(user)) && isLoading,
        error: error ? (error as Error).message : null,
        portfolio,
        netWorth,
        netWorthMoM,
        currentMonthReport,
        allocationRows,
        upsertAccount,
        deleteAccountItem,
        upsertCategory,
        deleteCategory,
        upsertTransaction,
        deleteTransaction,
        upsertTrade,
        deleteTrade,
        upsertAsset,
        deleteAsset,
        updateAllocationTarget,
        updateSettings,
        resetDemoData,
        refreshData,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
