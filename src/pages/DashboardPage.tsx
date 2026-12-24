import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, TrendingUp } from 'lucide-react';
import type { EChartsCoreOption } from 'echarts/core';
import { useFinance } from '../hooks/useFinanceData';
import { ASSET_CLASS_COLORS, ASSET_CLASS_LABELS, ASSET_CLASS_ORDER } from '../lib/constants';
import { formatPct, formatShortDate, formatTwd, pnlTextClass, todayIso } from '../lib/format';
import { EChart } from '../components/EChart';
import { OnboardingBanner } from '../components/OnboardingBanner';
import type { LayoutOutletContext } from '../components/Layout';

type RangeKey = '1M' | '6M' | '1Y' | 'ALL';

const RANGE_DAYS: Record<RangeKey, number> = {
  '1M': 30,
  '6M': 180,
  '1Y': 365,
  ALL: 99999,
};

export default function DashboardPage() {
  const { openQuickAdd } = useOutletContext<LayoutOutletContext>();
  const {
    dataset,
    netWorth,
    netWorthMoM,
    currentMonthReport,
    allocationRows,
    portfolio,
  } = useFinance();

  const [range, setRange] = useState<RangeKey>('6M');
  const colorScheme = dataset.profile.settings.colorScheme;
  const fxUsd = dataset.fxRates['USD_TWD'];

  const trendSeries = useMemo(() => {
    const today = todayIso();
    const cutoffMs = Date.parse(`${today}T00:00:00Z`) - RANGE_DAYS[range] * 86_400_000;
    const base = dataset.snapshots.filter((s) => s.date !== today);
    const merged = [
      ...base,
      {
        date: today,
        netWorth: netWorth.netWorthTwd,
        assets: netWorth.totalAssetsTwd,
        liabilities: netWorth.totalLiabilitiesTwd,
        byClass: netWorth.byClass,
      },
    ]
      .filter((s) => range === 'ALL' || Date.parse(`${s.date}T00:00:00Z`) >= cutoffMs)
      .sort((a, b) => a.date.localeCompare(b.date));
    return merged;
  }, [dataset.snapshots, netWorth, range]);

  const trendOption = useMemo<EChartsCoreOption>(
    () => ({
      grid: { top: 16, right: 12, bottom: 26, left: 60 },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (val: unknown) => formatTwd(Number(val)),
      },
      xAxis: {
        type: 'category',
        data: trendSeries.map((s) => formatShortDate(s.date)),
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: { color: '#64748b', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } },
        axisLabel: {
          color: '#64748b',
          fontSize: 11,
          formatter: (v: number) => (Math.abs(v) >= 10000 ? `${Math.round(v / 10000)}萬` : String(v)),
        },
      },
      series: [
        {
          name: '淨資產',
          type: 'line',
          smooth: true,
          symbolSize: 6,
          data: trendSeries.map((s) => s.netWorth),
          lineStyle: { width: 3, color: '#0f766e' },
          itemStyle: { color: '#0f766e' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(15, 118, 110, 0.25)' },
                { offset: 1, color: 'rgba(15, 118, 110, 0.02)' },
              ],
            },
          },
        },
      ],
    }),
    [trendSeries]
  );

  const allocOption = useMemo<EChartsCoreOption>(() => {
    const items = ASSET_CLASS_ORDER.map((cls) => ({
      name: ASSET_CLASS_LABELS[cls],
      value: Math.max(0, netWorth.byClass[cls] ?? 0),
      itemStyle: { color: ASSET_CLASS_COLORS[cls] },
    })).filter((i) => i.value > 0);

    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: { name: string; value: number; percent: number }) =>
          `${p.name}<br/>${formatTwd(p.value)}（${p.percent}%）`,
      },
      series: [
        {
          type: 'pie',
          radius: ['55%', '82%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          data: items.length > 0 ? items : [{ name: '尚無資產', value: 1, itemStyle: { color: '#cbd5e1' } }],
        },
      ],
    };
  }, [netWorth.byClass]);

  const driftAlerts = allocationRows.filter((r) => r.overThreshold && (r.actualTwd > 0 || r.targetPct > 0));
  const staleHoldings = portfolio.holdings.filter((h) => h.shares > 0 && h.isStale);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">總覽儀表板</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            基準幣別：TWD
            {fxUsd ? ` ・ USD/TWD ${fxUsd.rate.toFixed(2)}（${fxUsd.rateDate}）` : ''}
          </p>
        </div>
        <button type="button" onClick={() => openQuickAdd()} className="btn-primary">
          ＋ 快速記帳
        </button>
      </div>

      <OnboardingBanner onOpenQuickAdd={() => openQuickAdd()} />

      {/* PRD N7: 首頁最多 4 張卡片 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Card 1: 淨資產與走勢 */}
        <section className="card lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">淨資產（資產 − 負債）</p>
              <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">
                {formatTwd(netWorth.netWorthTwd)}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {netWorthMoM.baseDate ? (
                  <span className={`font-semibold tabular-nums ${pnlTextClass(netWorthMoM.deltaTwd, colorScheme)}`}>
                    較上期 {formatTwd(netWorthMoM.deltaTwd, true)}（{formatPct(netWorthMoM.deltaPct, 2, true)}）
                    <span className="ml-1 text-xs font-normal text-slate-400">vs {netWorthMoM.baseDate}</span>
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">每日開啟將自動累積淨值走勢快照</span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <span>總資產 {formatTwd(netWorth.totalAssetsTwd)}</span>
                <span>總負債 {formatTwd(netWorth.totalLiabilitiesTwd)}</span>
              </div>
            </div>

            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
              {(['1M', '6M', '1Y', 'ALL'] as RangeKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setRange(k)}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    range === k
                      ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-900 dark:text-teal-300'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  {k === 'ALL' ? '全部' : k}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <EChart option={trendOption} height={220} />
          </div>
        </section>

        {/* Card 2: 本月收支 */}
        <section className="card flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">本月收支（{currentMonthReport.month}）</h2>
            <Link to="/transactions" className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-300">
              明細 <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">收入</p>
              <p className="mt-1 text-base font-bold tabular-nums text-teal-700 dark:text-teal-300">
                {formatTwd(currentMonthReport.incomeTwd)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">支出</p>
              <p className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatTwd(currentMonthReport.expenseTwd)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">結餘</p>
              <p className={`mt-1 text-base font-bold tabular-nums ${pnlTextClass(currentMonthReport.netTwd, colorScheme)}`}>
                {formatTwd(currentMonthReport.netTwd, true)}
              </p>
            </div>
          </div>

          <div className="mt-4 flex-1 space-y-2">
            {currentMonthReport.categoryTotals.slice(0, 4).map((ct) => {
              const name = dataset.categories.find((c) => c.id === ct.categoryId)?.name ?? '其他';
              return (
                <div key={ct.categoryId} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-300">{name}</span>
                    <span className="tabular-nums text-slate-600 dark:text-slate-400">
                      {formatTwd(ct.amountTwd)}（{ct.sharePct.toFixed(1)}%）
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-teal-600"
                      style={{ width: `${Math.min(100, ct.sharePct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {currentMonthReport.categoryTotals.length === 0 && (
              <p className="py-6 text-center text-sm text-slate-400">
                本月尚無支出紀錄，按右下角「＋」開始記帳。
              </p>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-400">
            轉帳與餘額調整不計入收支・本月共 {currentMonthReport.transactionCount} 筆交易
          </p>
        </section>

        {/* Card 3: 資產配置環圖 */}
        <section className="card flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">資產配置比例</h2>
            <Link to="/allocation" className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-300">
              再平衡 <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-2 grid flex-1 grid-cols-1 items-center gap-3 sm:grid-cols-2">
            <EChart option={allocOption} height={190} />
            <div className="space-y-2 text-xs">
              {allocationRows
                .filter((r) => r.actualTwd > 0 || r.targetPct > 0)
                .map((r) => (
                  <div key={r.assetClass} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: ASSET_CLASS_COLORS[r.assetClass] }}
                      />
                      {r.label}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {r.actualPct.toFixed(1)}%
                      <span className="ml-1 font-normal text-slate-400">/ {r.targetPct}%</span>
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </section>

        {/* Card 4: 提醒與投資摘要 */}
        <section className="card lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">提醒與投資摘要</h2>
            <Link to="/portfolio" className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-300">
              投資績效 <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              {driftAlerts.map((r) => (
                <div
                  key={r.assetClass}
                  className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong>{r.label}</strong>偏離目標{' '}
                    <span className="tabular-nums font-semibold">
                      {r.driftPct > 0 ? '+' : ''}
                      {r.driftPct.toFixed(1)}
                    </span>{' '}
                    個百分點（門檻 ±{dataset.allocationTarget.driftThreshold}%）。
                  </span>
                </div>
              ))}

              {staleHoldings.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {staleHoldings.map((h) => h.symbol).join('、')} 報價超過 1 個交易日未更新，價格可能過期。
                  </span>
                </div>
              )}

              {driftAlerts.length === 0 && staleHoldings.length === 0 && (
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <CheckCircle2 className="h-5 w-5 text-teal-600" />
                  資產配置皆在目標容許範圍內，報價日期正常。
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">投資部位總市值</p>
                  <p className="text-lg font-bold tabular-nums">{formatTwd(portfolio.totalMarketValueTwd)}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">總報酬率 / 年化 XIRR</p>
                <p className={`text-sm font-bold tabular-nums ${pnlTextClass(portfolio.totalReturnPct ?? 0, colorScheme)}`}>
                  {formatPct(portfolio.totalReturnPct, 2, true)}
                  <span className="mx-1.5 text-slate-300">/</span>
                  {formatPct(portfolio.xirrPct, 2, true)}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
