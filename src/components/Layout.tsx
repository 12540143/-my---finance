import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Home,
  ReceiptText,
  Wallet,
  TrendingUp,
  PieChart,
  Settings,
  Plus,
  LogOut,
  ShieldCheck,
  WifiOff,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useEffect } from 'react';
import { OFFICIAL_NOTICE_TEXT } from '../lib/constants';
import { QuickAddModal } from './QuickAddModal';
import { Transaction } from '../types/finance';

const DESKTOP_NAV = [
  { to: '/', label: '首頁', icon: Home },
  { to: '/transactions', label: '記帳', icon: ReceiptText },
  { to: '/accounts', label: '資產帳戶', icon: Wallet },
  { to: '/allocation', label: '資產配置', icon: PieChart },
  { to: '/portfolio', label: '投資績效', icon: TrendingUp },
  { to: '/settings', label: '設定', icon: Settings },
];

const MOBILE_NAV = [
  { to: '/', label: '首頁', icon: Home },
  { to: '/transactions', label: '記帳', icon: ReceiptText },
  { to: '/accounts', label: '資產', icon: Wallet },
  { to: '/portfolio', label: '投資', icon: TrendingUp },
];

export interface LayoutOutletContext {
  openQuickAdd: (tx?: Transaction) => void;
}

export function Layout() {
  const { user, isDemo, logout } = useAuth();
  const location = useLocation();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  const openQuickAdd = (tx?: Transaction) => {
    setEditingTx(tx ?? null);
    setQuickAddOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white p-4 lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 px-2 py-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold leading-tight">WealthNote</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">個人資產管理</p>
          </div>
        </div>

        <nav className="mt-6 flex-1 space-y-1">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-teal-50 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-auto space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600" />
            <span className="truncate">
              {isDemo ? '本機範例體驗模式' : user?.displayName || user?.email || '已登入'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            {isDemo ? '返回登入頁' : '登出'}
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-h-screen flex-col pb-24 lg:pl-60 lg:pb-8">
        {isDemo && (
          <div className="flex items-center justify-between gap-2 bg-amber-50 px-4 py-2 text-xs text-amber-900 border-b border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-900">
            <span>
              目前為<strong>本機範例體驗模式</strong>：資料僅儲存在您的瀏覽器 localStorage，不會上傳雲端。
            </span>
            <button
              type="button"
              onClick={() => logout()}
              className="shrink-0 font-semibold underline hover:opacity-80"
            >
              改用 Google 登入
            </button>
          </div>
        )}

        {!isOnline && (
          <div className="flex items-center gap-2 bg-slate-800 px-4 py-2 text-xs text-white">
            <WifiOff className="h-4 w-4" />
            目前離線中：仍可正常記帳，恢復連線後將自動同步至雲端。
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 sm:px-6">
          <Outlet context={{ openQuickAdd } satisfies LayoutOutletContext} />
        </main>

        {/* PRD N2 官方聲明頁尾 */}
        <footer className="mx-auto mt-10 w-full max-w-5xl px-4 text-center text-xs leading-relaxed text-slate-500 sm:px-6 dark:text-slate-400">
          <p>{OFFICIAL_NOTICE_TEXT}</p>
          <p className="mt-1">
            資料來源與隱私承諾：個人資料預設且永遠私人，不嵌入任何廣告或第三方追蹤腳本。
          </p>
        </footer>
      </div>

      {/* 常駐快速記帳按鈕（N7 少步驟） */}
      <button
        type="button"
        onClick={() => openQuickAdd()}
        className="fixed right-5 bottom-20 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg transition hover:scale-105 hover:bg-teal-800 active:scale-95 lg:right-8 lg:bottom-8 dark:bg-teal-600 dark:hover:bg-teal-500"
        aria-label="快速記帳"
        title="快速記帳"
      >
        <Plus className="h-7 w-7" />
      </button>

      {/* Mobile bottom 5-tab navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-xs lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${
                  isActive
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400"
        >
          <MoreHorizontal className="h-5 w-5" />
          更多
        </button>
      </nav>

      {/* Mobile "More" drawer */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-base font-bold">更多功能</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1.5 text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-1">
              <NavLink
                to="/allocation"
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <PieChart className="h-5 w-5 text-teal-600" />
                資產配置與再平衡
              </NavLink>
              <NavLink
                to="/settings"
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Settings className="h-5 w-5 text-teal-600" />
                設定、匯出與資料管理
              </NavLink>
              <button
                type="button"
                onClick={() => logout()}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
              >
                <LogOut className="h-5 w-5" />
                {isDemo ? '返回登入頁' : '登出'}
              </button>
            </div>
          </div>
        </div>
      )}

      <QuickAddModal
        open={quickAddOpen}
        editingTx={editingTx}
        onClose={() => {
          setQuickAddOpen(false);
          setEditingTx(null);
        }}
      />
    </div>
  );
}
