import { useState } from 'react';
import { AlertTriangle, Calculator, Plus, Trash2, X } from 'lucide-react';
import { useFinance } from '../hooks/useFinanceData';
import { TRADE_SIDE_LABELS } from '../lib/constants';
import {
  formatNumber,
  formatPct,
  formatTwd,
  generateId,
  pnlTextClass,
  todayIso,
} from '../lib/format';
import {
  AssetClass,
  FormulaExplanation,
  HoldingSummary,
  Horizon,
  MarketCode,
  Trade,
  TradeSide,
} from '../types/finance';
import { FormulaModal } from '../components/FormulaModal';

export default function PortfolioPage() {
  const { dataset, portfolio, upsertTrade, deleteTrade } = useFinance();
  const colorScheme = dataset.profile.settings.colorScheme;

  const [formula, setFormula] = useState<FormulaExplanation | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Trade form state
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [market, setMarket] = useState<MarketCode>('TW');
  const [assetClass, setAssetClass] = useState<AssetClass>('stock');
  const [horizon, setHorizon] = useState<Horizon>('long');
  const [side, setSide] = useState<TradeSide>('buy');
  const [quantityStr, setQuantityStr] = useState('1000');
  const [priceStr, setPriceStr] = useState('');
  const [feeStr, setFeeStr] = useState('0');
  const [taxStr, setTaxStr] = useState('0');
  const [date, setDate] = useState(todayIso());
  const [accountId, setAccountId] = useState(
    dataset.accounts.find((a) => a.type === 'stock' || a.type === 'etf')?.id ??
      dataset.accounts[0]?.id ??
      ''
  );
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);

  const openHoldingFormula = (h: HoldingSummary) => {
    const netProfit = h.unrealizedPnlTwd + h.realizedPnlTwd + h.dividendIncomeTwd;
    setFormula({
      title: `${h.symbol} ${h.name} 績效驗算`,
      valueText: `${formatPct(h.totalReturnPct, 2, true)}（XIRR ${formatPct(h.xirrPct, 2, true)}）`,
      formula:
        '平均成本 = 剩餘總成本 ÷ 剩餘股數\n未實現損益 = (目前市值 − 剩餘總成本)\n總報酬率 = (未實現損益 + 已實現損益 + 現金股利) ÷ 累計投入成本',
      substitution: `剩餘股數 = ${formatNumber(h.shares, 0)} 股\n平均成本 = ${formatNumber(h.avgCost, 2)}\n目前報價 = ${h.marketPrice ?? '無報價（暫以成本計）'}（日期：${h.priceDate ?? '—'}）\n未實現損益 = ${formatTwd(h.unrealizedPnlTwd, true)}\n已實現損益 = ${formatTwd(h.realizedPnlTwd, true)}\n現金股利 = ${formatTwd(h.dividendIncomeTwd, true)}\n淨損益合計 = ${formatTwd(netProfit, true)}`,
      sources: h.cashFlows.map((cf) => ({
        label: `${cf.date}・${cf.label}`,
        value: formatTwd(cf.amount, true),
      })),
      note: '所有報酬皆由交易紀錄依平均成本法即時計算，使用者無法手動修改報酬率（PRD N3）。報價來源：TWSE / TPEx OpenAPI。',
    });
  };

  const openPortfolioXirrFormula = () => {
    setFormula({
      title: '整體投資組合 XIRR 年化報酬率',
      valueText: formatPct(portfolio.xirrPct, 2, true),
      formula: 'Σ [ Cᵢ / (1 + r)^((dᵢ − d₀) / 365) ] = 0',
      substitution: `買進視為負現金流，賣出／現金股利／目前總市值（${formatTwd(portfolio.totalMarketValueTwd)}）視為正現金流，以數值方法求解年化報酬率 r。`,
      sources: portfolio.allCashFlows.map((cf) => ({
        label: `${cf.date}・${cf.label}`,
        value: formatTwd(cf.amount, true),
      })),
      note: '此數字完全依據您輸入的交易紀錄與最新報價計算，不捏造任何績效。',
    });
  };

  const handleSaveTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbol.trim()) return;
    const trade: Trade = {
      id: generateId('tr'),
      accountId: accountId || 'default-broker',
      symbol: symbol.trim().toUpperCase(),
      name: name.trim() || undefined,
      market,
      assetClass,
      horizon,
      side,
      quantity: Number(quantityStr) || (side === 'cashDividend' ? 1 : 0),
      price: Number(priceStr) || 0,
      fee: Number(feeStr) || 0,
      tax: Number(taxStr) || 0,
      date,
      createdAt: new Date().toISOString(),
    };
    await upsertTrade(trade);
    setModalOpen(false);
    setSymbol('');
    setName('');
    setPriceStr('');
    setFeeStr('0');
    setTaxStr('0');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">投資績效</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            平均成本法即時計算，點擊任一數字可展開公式與交易來源。
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> 新增交易紀錄
        </button>
      </div>

      {/* 總覽指標卡 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">總市值</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{formatTwd(portfolio.totalMarketValueTwd)}</p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">成本 {formatTwd(portfolio.totalCostTwd)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">未實現損益</p>
          <p className={`mt-1 text-xl font-bold tabular-nums ${pnlTextClass(portfolio.totalUnrealizedPnlTwd, colorScheme)}`}>
            {formatTwd(portfolio.totalUnrealizedPnlTwd, true)}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            已實現 {formatTwd(portfolio.totalRealizedPnlTwd, true)}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">股利收入</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-teal-700 dark:text-teal-300">
            {formatTwd(portfolio.totalDividendIncomeTwd)}
          </p>
          <p className="mt-1 text-xs text-slate-400">累計現金股利</p>
        </div>
        <button
          type="button"
          onClick={openPortfolioXirrFormula}
          className="card p-4 text-left transition hover:border-teal-500"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>年化 XIRR</span>
            <Calculator className="h-3.5 w-3.5 text-teal-600" />
          </div>
          <p className={`mt-1 text-xl font-bold tabular-nums ${pnlTextClass(portfolio.xirrPct ?? 0, colorScheme)}`}>
            {formatPct(portfolio.xirrPct, 2, true)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            總報酬率 {formatPct(portfolio.totalReturnPct, 2, true)}
          </p>
        </button>
      </div>

      {/* 持股明細表 */}
      <div className="card overflow-x-auto">
        <h2 className="mb-3 text-base font-bold">持股明細（點擊列查看公式與來源）</h2>
        {portfolio.holdings.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            尚無投資交易紀錄，請點擊右上方「新增交易紀錄」。
          </p>
        ) : (
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 pr-3">標的</th>
                <th className="py-2 px-3 text-right">股數 / 均價</th>
                <th className="py-2 px-3 text-right">最新報價 / 日期</th>
                <th className="py-2 px-3 text-right">市值 (TWD)</th>
                <th className="py-2 px-3 text-right">未實現損益</th>
                <th className="py-2 pl-3 text-right">總報酬 / XIRR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {portfolio.holdings.map((h) => (
                <tr
                  key={h.symbol}
                  onClick={() => openHoldingFormula(h)}
                  className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <td className="py-3 pr-3">
                    <div className="font-semibold">
                      {h.symbol} <span className="font-normal text-slate-500">{h.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {h.market} ・ 股利 {formatTwd(h.dividendIncomeTwd)}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    <div>{formatNumber(h.shares, 0)} 股</div>
                    <div className="text-xs text-slate-400">均價 {formatNumber(h.avgCost, 2)}</div>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    <div>{h.marketPrice !== null ? formatNumber(h.marketPrice, 2) : '—'}</div>
                    <div className="inline-flex items-center justify-end gap-1 text-[11px]">
                      {h.isStale && h.shares > 0 && (
                        <AlertTriangle className="h-3 w-3 text-rose-500" />
                      )}
                      <span className={h.isStale && h.shares > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}>
                        {h.priceDate ?? '無報價'}
                        {h.isStale && h.shares > 0 ? '（可能過期）' : ''}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-semibold tabular-nums">
                    {formatTwd(h.marketValueTwd)}
                  </td>
                  <td className={`py-3 px-3 text-right font-semibold tabular-nums ${pnlTextClass(h.unrealizedPnlTwd, colorScheme)}`}>
                    {formatTwd(h.unrealizedPnlTwd, true)}
                  </td>
                  <td className={`py-3 pl-3 text-right font-semibold tabular-nums ${pnlTextClass(h.totalReturnPct ?? 0, colorScheme)}`}>
                    <div>{formatPct(h.totalReturnPct, 2, true)}</div>
                    <div className="text-xs font-normal opacity-80">XIRR {formatPct(h.xirrPct, 2, true)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 原始交易紀錄 */}
      <div className="card">
        <h2 className="mb-3 text-base font-bold">投資交易紀錄（{dataset.trades.length}）</h2>
        {dataset.trades.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">尚無交易紀錄</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {dataset.trades.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <span className="mr-2 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {TRADE_SIDE_LABELS[t.side]}
                  </span>
                  <span className="font-semibold">{t.symbol}</span>
                  <span className="ml-2 text-xs text-slate-500">{t.date}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    {t.side === 'cashDividend'
                      ? `股利 ${formatNumber(t.price, 0)}`
                      : t.side === 'split'
                        ? `比例 1:${t.quantity}`
                        : `${formatNumber(t.quantity, 0)} 股 @ ${formatNumber(t.price, 2)}`}
                    {(t.fee > 0 || t.tax > 0) && `（費 ${t.fee} / 稅 ${t.tax}）`}
                  </span>
                  {confirmDelId === t.id ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteTrade(t.id);
                        setConfirmDelId(null);
                      }}
                      className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white"
                    >
                      確認
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelId(t.id)}
                      className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                      aria-label="刪除交易"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 新增交易 Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveTrade}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3.5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">新增投資交易</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">類型</label>
                <select value={side} onChange={(e) => setSide(e.target.value as TradeSide)} className="input-field text-sm">
                  {Object.entries(TRADE_SIDE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">日期</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input-field text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">代號 *</label>
                <input value={symbol} onChange={(e) => setSymbol(e.target.value)} required placeholder="例如：0050" className="input-field text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">名稱（選填）</label>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="元大台灣50" className="input-field text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">市場</label>
                <select value={market} onChange={(e) => setMarket(e.target.value as MarketCode)} className="input-field text-sm">
                  <option value="TW">台股</option>
                  <option value="US">美股</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">配置類別</label>
                <select value={assetClass} onChange={(e) => setAssetClass(e.target.value as AssetClass)} className="input-field text-sm">
                  <option value="stock">股票 / ETF</option>
                  <option value="bond">債券</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">期限</label>
                <select value={horizon} onChange={(e) => setHorizon(e.target.value as Horizon)} className="input-field text-sm">
                  <option value="short">短期</option>
                  <option value="mid">中期</option>
                  <option value="long">長期</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {side !== 'cashDividend' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    {side === 'split' ? '分割比例（如 4 表示 1 拆 4）' : '股數 *'}
                  </label>
                  <input type="number" step="any" min="0.0001" required value={quantityStr} onChange={(e) => setQuantityStr(e.target.value)} className="input-field text-sm tabular-nums" />
                </div>
              )}
              <div className={side === 'cashDividend' ? 'col-span-2' : ''}>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  {side === 'cashDividend' ? '總現金股利金額 *' : '成交單價'}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required={side !== 'split' && side !== 'stockDividend'}
                  value={priceStr}
                  onChange={(e) => setPriceStr(e.target.value)}
                  className="input-field text-sm tabular-nums"
                />
              </div>
            </div>
            {(side === 'buy' || side === 'sell' || side === 'cashDividend') && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">手續費</label>
                  <input type="number" step="any" min="0" value={feeStr} onChange={(e) => setFeeStr(e.target.value)} className="input-field text-sm tabular-nums" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">證交稅 / 稅金</label>
                  <input type="number" step="any" min="0" value={taxStr} onChange={(e) => setTaxStr(e.target.value)} className="input-field text-sm tabular-nums" />
                </div>
              </div>
            )}
            {dataset.accounts.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">證券帳戶</label>
                <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="input-field text-sm">
                  {dataset.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                取消
              </button>
              <button type="submit" className="btn-primary">
                儲存交易
              </button>
            </div>
          </form>
        </div>
      )}

      <FormulaModal explanation={formula} onClose={() => setFormula(null)} />
    </div>
  );
}
