import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { EChartsCoreOption } from 'echarts/core';
import { useFinance } from '../hooks/useFinanceData';
import { ASSET_CLASS_LABELS, ASSET_CLASS_ORDER, HORIZON_LABELS } from '../lib/constants';
import { formatTwd, todayIso } from '../lib/format';
import { EChart } from '../components/EChart';
import { AssetClass } from '../types/finance';

type Dimension = 'class' | 'currency' | 'market' | 'horizon';

export default function AllocationPage() {
  const { dataset, netWorth, allocationRows, updateAllocationTarget } = useFinance();

  const [dimension, setDimension] = useState<Dimension>('class');
  const [draftTargets, setDraftTargets] = useState<Record<AssetClass, number>>(
    () => ({ ...dataset.allocationTarget.targets })
  );
  const [draftThreshold, setDraftThreshold] = useState<number>(
    dataset.allocationTarget.driftThreshold
  );
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const sumPct = useMemo(
    () => ASSET_CLASS_ORDER.reduce((s, k) => s + (Number(draftTargets[k]) || 0), 0),
    [draftTargets]
  );
  const isValidSum = Math.abs(sumPct - 100) < 0.001;

  const handleSaveTarget = async () => {
    if (!isValidSum) return;
    await updateAllocationTarget({
      targets: { ...draftTargets },
      driftThreshold: Math.max(1, Math.min(50, Number(draftThreshold) || 5)),
      updatedAt: todayIso(),
    });
    setSaveMsg('已儲存目標配置');
    setTimeout(() => setSaveMsg(null), 2500);
  };

  const dimensionItems = useMemo(() => {
    const total = netWorth.totalAssetsTwd || 1;
    if (dimension === 'currency') {
      return [
        { label: '新台幣 (TWD)', value: netWorth.byCurrency.TWD, pct: (netWorth.byCurrency.TWD / total) * 100 },
        { label: '美元 (USD 折合)', value: netWorth.byCurrency.USD, pct: (netWorth.byCurrency.USD / total) * 100 },
      ];
    }
    if (dimension === 'market') {
      return [
        { label: '台股市場', value: netWorth.byMarket.TW, pct: (netWorth.byMarket.TW / total) * 100 },
        { label: '美股市場', value: netWorth.byMarket.US, pct: (netWorth.byMarket.US / total) * 100 },
        { label: '現金／非市場資產', value: netWorth.byMarket.nonMarket, pct: (netWorth.byMarket.nonMarket / total) * 100 },
      ];
    }
    if (dimension === 'horizon') {
      return [
        { label: HORIZON_LABELS.short, value: netWorth.byHorizon.short, pct: (netWorth.byHorizon.short / total) * 100 },
        { label: HORIZON_LABELS.mid, value: netWorth.byHorizon.mid, pct: (netWorth.byHorizon.mid / total) * 100 },
        { label: HORIZON_LABELS.long, value: netWorth.byHorizon.long, pct: (netWorth.byHorizon.long / total) * 100 },
      ];
    }
    return allocationRows.map((r) => ({ label: r.label, value: r.actualTwd, pct: r.actualPct }));
  }, [dimension, netWorth, allocationRows]);

  const compareOption = useMemo<EChartsCoreOption>(() => {
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { bottom: 0, textStyle: { color: '#64748b' } },
      grid: { top: 16, right: 16, bottom: 38, left: 48 },
      xAxis: {
        type: 'category',
        data: allocationRows.map((r) => r.label),
        axisLabel: { color: '#475569', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: '#64748b', formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } },
      },
      series: [
        {
          name: '實際比例',
          type: 'bar',
          data: allocationRows.map((r) => Number(r.actualPct.toFixed(1))),
          itemStyle: { color: '#0f766e', borderRadius: [6, 6, 0, 0] },
        },
        {
          name: '目標比例',
          type: 'bar',
          data: allocationRows.map((r) => r.targetPct),
          itemStyle: { color: '#94a3b8', borderRadius: [6, 6, 0, 0] },
        },
      ],
    };
  }, [allocationRows]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">資產配置與再平衡</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          總資產基準：{formatTwd(netWorth.totalAssetsTwd)}（不包含負債）。
        </p>
      </div>

      {/* 維度切換 */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">配置維度檢視</h2>
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
            {(
              [
                ['class', '資產類別'],
                ['currency', '幣別'],
                ['market', '市場'],
                ['horizon', '短／中／長期'],
              ] as [Dimension, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setDimension(k)}
                className={`rounded-lg px-3 py-1.5 transition ${
                  dimension === k
                    ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-900 dark:text-teal-300'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {dimensionItems.map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{item.label}</span>
                <span className="tabular-nums text-slate-600 dark:text-slate-300">
                  {formatTwd(item.value)}（{item.pct.toFixed(1)}%）
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, item.pct))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 實際 vs 目標圖表 */}
      <div className="card">
        <h2 className="mb-2 text-base font-bold">實際比例 vs 目標比例</h2>
        <EChart option={compareOption} height={240} />
      </div>

      {/* 再平衡試算表 */}
      <div className="card overflow-x-auto">
        <h2 className="mb-3 text-base font-bold">偏離度與再平衡金額</h2>
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="py-2 pr-3">資產類別</th>
              <th className="py-2 px-3 text-right">目前金額</th>
              <th className="py-2 px-3 text-right">實際 %</th>
              <th className="py-2 px-3 text-right">目標 %</th>
              <th className="py-2 px-3 text-right">偏離</th>
              <th className="py-2 pl-3 text-right">再平衡金額</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {allocationRows.map((r) => (
              <tr key={r.assetClass}>
                <td className="py-3 pr-3 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    {r.label}
                    {r.overThreshold && (
                      <AlertTriangle className="h-4 w-4 text-amber-500" aria-label="超過偏離門檻" />
                    )}
                  </span>
                </td>
                <td className="py-3 px-3 text-right tabular-nums">{formatTwd(r.actualTwd)}</td>
                <td className="py-3 px-3 text-right tabular-nums">{r.actualPct.toFixed(1)}%</td>
                <td className="py-3 px-3 text-right tabular-nums">{r.targetPct}%</td>
                <td
                  className={`py-3 px-3 text-right tabular-nums font-semibold ${
                    r.overThreshold ? 'text-amber-600 dark:text-amber-400' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {r.driftPct > 0 ? '+' : ''}
                  {r.driftPct.toFixed(1)} pp
                </td>
                <td className="py-3 pl-3 text-right tabular-nums font-semibold">
                  {r.rebalanceTwd > 0 ? (
                    <span className="text-teal-700 dark:text-teal-300">
                      買入 {formatTwd(r.rebalanceTwd)}
                    </span>
                  ) : r.rebalanceTwd < 0 ? (
                    <span className="text-slate-600 dark:text-slate-300">
                      賣出 {formatTwd(Math.abs(r.rebalanceTwd))}
                    </span>
                  ) : (
                    <span className="text-slate-400">維持</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-400">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <p>
            再平衡結果僅依您設定的比例計算調整金額，不構成任何投資建議，也不推薦任何個別標的。
          </p>
        </div>
      </div>

      {/* 目標比例設定 */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">設定目標配置比例</h2>
          <span
            className={`text-sm font-bold tabular-nums ${
              isValidSum ? 'text-teal-700 dark:text-teal-300' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            合計：{sumPct}% {isValidSum ? '✓' : '（必須等於 100%）'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {ASSET_CLASS_ORDER.map((cls) => (
            <div key={cls}>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {ASSET_CLASS_LABELS[cls]} (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={draftTargets[cls]}
                onChange={(e) =>
                  setDraftTargets((prev) => ({
                    ...prev,
                    [cls]: Number(e.target.value),
                  }))
                }
                className="input-field text-sm tabular-nums"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
          <div className="w-48">
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              首頁偏離提醒門檻（± pp）
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={draftThreshold}
              onChange={(e) => setDraftThreshold(Number(e.target.value))}
              className="input-field text-sm tabular-nums"
            />
          </div>

          <div className="flex items-center gap-3">
            {saveMsg && (
              <span className="inline-flex items-center gap-1 text-sm text-teal-700 dark:text-teal-300">
                <CheckCircle2 className="h-4 w-4" /> {saveMsg}
              </span>
            )}
            <button
              type="button"
              disabled={!isValidSum}
              onClick={handleSaveTarget}
              className="btn-primary"
            >
              儲存目標配置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
