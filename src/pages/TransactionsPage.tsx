import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Search, Trash2 } from 'lucide-react';
import type { EChartsCoreOption } from 'echarts/core';
import { useFinance } from '../hooks/useFinanceData';
import { calculateMonthlyReport } from '../lib/calculations';
import { currentMonthKey, formatCurrency, formatPct, formatTwd, pnlTextClass } from '../lib/format';
import { EChart } from '../components/EChart';
import type { LayoutOutletContext } from '../components/Layout';
import { Transaction } from '../types/finance';

const TX_LABEL: Record<Transaction['type'], string> = {
  expense: '支出',
  income: '收入',
  transfer: '轉帳',
  adjust: '調整',
};

export default function TransactionsPage() {
  const { openQuickAdd } = useOutletContext<LayoutOutletContext>();
  const { dataset, deleteTransaction } = useFinance();

  const [month, setMonth] = useState(() => currentMonthKey());
  const [filterCat, setFilterCat] = useState('');
  const [filterAcc, setFilterAcc] = useState('');
  const [keyword, setKeyword] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const colorScheme = dataset.profile.settings.colorScheme;
  const catMap = useMemo(() => new Map(dataset.categories.map((c) => [c.id, c.name])), [dataset.categories]);
  const accMap = useMemo(() => new Map(dataset.accounts.map((a) => [a.id, a.name])), [dataset.accounts]);

  const report = useMemo(
    () => calculateMonthlyReport(dataset.transactions, month, dataset.fxRates),
    [dataset.transactions, month, dataset.fxRates]
  );

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return dataset.transactions.filter((tx) => {
      if (!tx.date.startsWith(month)) return false;
      if (filterCat && tx.categoryId !== filterCat) return false;
      if (filterAcc && tx.accountId !== filterAcc && tx.toAccountId !== filterAcc) return false;
      if (kw) {
        const hay = `${tx.note ?? ''} ${catMap.get(tx.categoryId ?? '') ?? ''} ${accMap.get(tx.accountId) ?? ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [dataset.transactions, month, filterCat, filterAcc, keyword, catMap, accMap]);

  const barOption = useMemo<EChartsCoreOption>(() => {
    const top = report.categoryTotals.slice(0, 6);
    return {
      grid: { top: 12, right: 20, bottom: 24, left: 68 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v: unknown) => formatTwd(Number(v)),
      },
      xAxis: {
        type: 'value',
        axisLabel: { color: '#64748b', fontSize: 11 },
        splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: top.map((t) => catMap.get(t.categoryId) ?? '其他'),
        axisLabel: { color: '#475569', fontSize: 12 },
      },
      series: [
        {
          type: 'bar',
          data: top.map((t) => t.amountTwd),
          barMaxWidth: 22,
          itemStyle: { color: '#0f766e', borderRadius: [0, 6, 6, 0] },
        },
      ],
    };
  }, [report.categoryTotals, catMap]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">記帳與月報</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            轉帳與餘額調整不計入收支統計，但會正確更新帳戶餘額。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="input-field w-auto py-2 text-sm"
          />
          <button type="button" onClick={() => openQuickAdd()} className="btn-primary">
            ＋ 新增
          </button>
        </div>
      </div>

      {/* 月報摘要 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card space-y-3">
          <h2 className="text-sm font-bold text-slate-600 dark:text-slate-300">{month} 收支摘要</h2>
          <div className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500">收入</span>
              <span className="font-semibold text-teal-700 dark:text-teal-300">{formatTwd(report.incomeTwd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">支出</span>
              <span className="font-semibold">{formatTwd(report.expenseTwd)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
              <span className="font-medium">本月結餘</span>
              <span className={`font-bold ${pnlTextClass(report.netTwd, colorScheme)}`}>
                {formatTwd(report.netTwd, true)}
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            較上月支出：
            {report.prevExpenseTwd > 0
              ? `${formatTwd(report.expenseDeltaTwd, true)}（${formatPct(report.expenseDeltaPct, 1, true)}）`
              : '尚無上月資料'}
          </p>
        </div>

        <div className="card lg:col-span-2">
          <h2 className="mb-2 text-sm font-bold text-slate-600 dark:text-slate-300">支出分類排行</h2>
          {report.categoryTotals.length > 0 ? (
            <EChart option={barOption} height={180} />
          ) : (
            <div className="flex h-[180px] items-center justify-center text-sm text-slate-400">
              該月份無支出資料
            </div>
          )}
        </div>
      </div>

      {/* 篩選列 */}
      <div className="card flex flex-wrap gap-3 p-4">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜尋備註、分類或帳戶…"
            className="input-field py-2 pl-9 text-sm"
          />
        </div>
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="input-field w-auto py-2 text-sm"
        >
          <option value="">全部分類</option>
          {dataset.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.kind === 'income' ? '收' : '支'}・{c.name}
            </option>
          ))}
        </select>
        <select
          value={filterAcc}
          onChange={(e) => setFilterAcc(e.target.value)}
          className="input-field w-auto py-2 text-sm"
        >
          <option value="">全部帳戶</option>
          {dataset.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* 交易列表 */}
      <div className="card overflow-hidden p-0">
        {filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">
            沒有符合條件的交易紀錄。
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((tx) => {
              const catName =
                tx.type === 'transfer'
                  ? `轉帳 → ${accMap.get(tx.toAccountId ?? '') ?? '未知帳戶'}`
                  : tx.type === 'adjust'
                    ? '餘額調整'
                    : catMap.get(tx.categoryId ?? '') ?? '未分類';
              const accName = accMap.get(tx.accountId) ?? '未知帳戶';
              const signedAmount =
                tx.type === 'income' ? tx.amount : tx.type === 'expense' ? -tx.amount : tx.amount;

              return (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {TX_LABEL[tx.type]}
                      </span>
                      <span className="font-semibold text-sm">{catName}</span>
                      {tx.note && (
                        <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {tx.note}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {tx.date} ・ {accName}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        tx.type === 'transfer'
                          ? 'text-slate-600 dark:text-slate-300'
                          : tx.type === 'income'
                            ? 'text-teal-700 dark:text-teal-300'
                            : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatCurrency(signedAmount, tx.currency, { signed: tx.type !== 'transfer' })}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openQuickAdd(tx)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                        aria-label="編輯交易"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {confirmDeleteId === tx.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteTransaction(tx.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white"
                        >
                          確認刪除
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tx.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                          aria-label="刪除交易"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
