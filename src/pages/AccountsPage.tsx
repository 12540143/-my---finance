import { useMemo, useState } from 'react';
import { Archive, Pencil, Plus, Scale, X } from 'lucide-react';
import { useFinance } from '../hooks/useFinanceData';
import {
  ACCOUNT_ASSET_CLASS_MAP,
  ACCOUNT_GROUP_LABELS,
  ACCOUNT_GROUP_MAP,
  ACCOUNT_TYPE_LABELS,
  HORIZON_LABELS,
} from '../lib/constants';
import { formatCurrency, formatTwd, fromMinorUnit, generateId, todayIso, toMinorUnit } from '../lib/format';
import { Account, AccountType, AssetClass, Currency, Horizon, ManualAsset } from '../types/finance';

const GROUP_ORDER: ('cash' | 'investment' | 'otherAsset' | 'liability')[] = [
  'cash',
  'investment',
  'otherAsset',
  'liability',
];

export default function AccountsPage() {
  const {
    dataset,
    netWorth,
    upsertAccount,
    upsertTransaction,
    upsertAsset,
    deleteAsset,
  } = useFinance();

  const [showArchived, setShowArchived] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accModalOpen, setAccModalOpen] = useState(false);
  const [adjustAcc, setAdjustAcc] = useState<Account | null>(null);
  const [targetActualBal, setTargetActualBal] = useState('');

  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<ManualAsset | null>(null);

  // Account form state
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [type, setType] = useState<AccountType>('checking');
  const [currency, setCurrency] = useState<Currency>('TWD');
  const [openingBalStr, setOpeningBalStr] = useState('0');
  const [horizon, setHorizon] = useState<Horizon>('short');
  const [includeInNetWorth, setIncludeInNetWorth] = useState(true);

  // Manual asset form state
  const [assetName, setAssetName] = useState('');
  const [assetType, setAssetType] = useState<ManualAsset['type']>('property');
  const [assetClass, setAssetClass] = useState<AssetClass>('realEstate');
  const [assetValueStr, setAssetValueStr] = useState('');
  const [assetCurrency, setAssetCurrency] = useState<Currency>('TWD');
  const [assetHorizon, setAssetHorizon] = useState<Horizon>('long');
  const [assetValuedAt, setAssetValuedAt] = useState(todayIso());

  const openAccountModal = (acc?: Account) => {
    if (acc) {
      setEditingAccount(acc);
      setName(acc.name);
      setInstitution(acc.institution);
      setType(acc.type);
      setCurrency(acc.currency);
      setOpeningBalStr(String(fromMinorUnit(acc.openingBalance, acc.currency)));
      setHorizon(acc.horizon);
      setIncludeInNetWorth(acc.includeInNetWorth);
    } else {
      setEditingAccount(null);
      setName('');
      setInstitution('');
      setType('checking');
      setCurrency('TWD');
      setOpeningBalStr('0');
      setHorizon('short');
      setIncludeInNetWorth(true);
    }
    setAccModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const acc: Account = {
      id: editingAccount?.id ?? generateId('acc'),
      name: name.trim(),
      institution: institution.trim() || '自訂',
      type,
      currency,
      openingBalance: toMinorUnit(Number(openingBalStr) || 0, currency),
      includeInNetWorth,
      horizon,
      archived: editingAccount?.archived ?? false,
      createdAt: editingAccount?.createdAt ?? todayIso(),
    };
    await upsertAccount(acc);
    setAccModalOpen(false);
  };

  const handleBalanceAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustAcc) return;
    const currentMinor = netWorth.accountBalances[adjustAcc.id] ?? 0;
    const targetMinor = toMinorUnit(Number(targetActualBal), adjustAcc.currency);
    const diff = targetMinor - currentMinor;
    if (diff === 0) {
      setAdjustAcc(null);
      return;
    }
    const now = new Date().toISOString();
    await upsertTransaction({
      id: generateId('tx'),
      type: 'adjust',
      amount: diff,
      currency: adjustAcc.currency,
      accountId: adjustAcc.id,
      date: todayIso(),
      note: `餘額調整至 ${formatCurrency(targetMinor, adjustAcc.currency)}`,
      createdAt: now,
      updatedAt: now,
    });
    setAdjustAcc(null);
  };

  const openAssetModal = (a?: ManualAsset) => {
    if (a) {
      setEditingAsset(a);
      setAssetName(a.name);
      setAssetType(a.type);
      setAssetClass(a.assetClass);
      setAssetValueStr(String(fromMinorUnit(a.value, a.currency)));
      setAssetCurrency(a.currency);
      setAssetHorizon(a.horizon);
      setAssetValuedAt(a.valuedAt);
    } else {
      setEditingAsset(null);
      setAssetName('');
      setAssetType('property');
      setAssetClass('realEstate');
      setAssetValueStr('');
      setAssetCurrency('TWD');
      setAssetHorizon('long');
      setAssetValuedAt(todayIso());
    }
    setAssetModalOpen(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetName.trim()) return;
    await upsertAsset({
      id: editingAsset?.id ?? generateId('ast'),
      name: assetName.trim(),
      type: assetType,
      assetClass,
      value: toMinorUnit(Number(assetValueStr) || 0, assetCurrency),
      currency: assetCurrency,
      horizon: assetHorizon,
      valuedAt: assetValuedAt,
    });
    setAssetModalOpen(false);
  };

  const groupedAccounts = useMemo(() => {
    const visible = dataset.accounts.filter((a) => showArchived || !a.archived);
    return GROUP_ORDER.map((group) => {
      const items = visible.filter((a) => ACCOUNT_GROUP_MAP[a.type] === group);
      const subtotalTwd = items
        .filter((a) => a.includeInNetWorth)
        .reduce((sum, a) => sum + (netWorth.accountValuesTwd[a.id] ?? 0), 0);
      return { group, label: ACCOUNT_GROUP_LABELS[group], items, subtotalTwd };
    });
  }, [dataset.accounts, showArchived, netWorth.accountValuesTwd]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">資產與帳戶管理</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            淨資產 = 總資產 {formatTwd(netWorth.totalAssetsTwd)} − 總負債{' '}
            {formatTwd(netWorth.totalLiabilitiesTwd)} ={' '}
            <strong className="text-slate-900 dark:text-white">{formatTwd(netWorth.netWorthTwd)}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="btn-secondary text-xs"
          >
            {showArchived ? '隱藏已封存' : '顯示已封存'}
          </button>
          <button type="button" onClick={() => openAssetModal()} className="btn-secondary">
            ＋ 手動估值資產
          </button>
          <button type="button" onClick={() => openAccountModal()} className="btn-primary">
            <Plus className="h-4 w-4" /> 新增帳戶
          </button>
        </div>
      </div>

      {/* 依類型分組的帳戶列表 */}
      <div className="space-y-4">
        {groupedAccounts.map(({ group, label, items, subtotalTwd }) => (
          <section key={group} className="card">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-base font-bold">
                {label} <span className="text-xs font-normal text-slate-400">({items.length})</span>
              </h2>
              <span className="text-sm font-bold tabular-nums">
                {group === 'liability' ? `-${formatTwd(Math.abs(subtotalTwd))}` : formatTwd(subtotalTwd)}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">尚無{label}</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((acc) => {
                  const balMinor = netWorth.accountBalances[acc.id] ?? 0;
                  const valTwd = netWorth.accountValuesTwd[acc.id] ?? 0;
                  return (
                    <li
                      key={acc.id}
                      className={`flex flex-wrap items-center justify-between gap-3 py-3 ${acc.archived ? 'opacity-50' : ''}`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm">{acc.name}</span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {ACCOUNT_TYPE_LABELS[acc.type]}
                          </span>
                          <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                            {HORIZON_LABELS[acc.horizon].slice(0, 2)}
                          </span>
                          {!acc.includeInNetWorth && (
                            <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                              不計入淨值
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {acc.institution} ・ {acc.currency}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right tabular-nums">
                          <p className="text-sm font-bold">{formatCurrency(balMinor, acc.currency)}</p>
                          {acc.currency !== 'TWD' && (
                            <p className="text-[11px] text-slate-400">≈ {formatTwd(valTwd)}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustAcc(acc);
                              setTargetActualBal(String(fromMinorUnit(balMinor, acc.currency)));
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700 dark:hover:bg-slate-800"
                            title="餘額調整"
                          >
                            <Scale className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openAccountModal(acc)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                            title="編輯帳戶"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => upsertAccount({ ...acc, archived: !acc.archived })}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-amber-700 dark:hover:bg-slate-800"
                            title={acc.archived ? '解除封存' : '封存帳戶'}
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}

        {/* 無市場報價資產（不動產、儲蓄險等） */}
        <section className="card">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="text-base font-bold">
              手動估值資產 <span className="text-xs font-normal text-slate-400">({dataset.assets.length})</span>
            </h2>
            <span className="text-xs text-slate-500">不動產、儲蓄型保單等無市價資產</span>
          </div>
          {dataset.assets.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">尚無手動估值資產</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {dataset.assets.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold">{a.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      估值日期：{a.valuedAt} ・ {HORIZON_LABELS[a.horizon].slice(0, 2)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold tabular-nums">{formatCurrency(a.value, a.currency)}</span>
                    <button
                      type="button"
                      onClick={() => openAssetModal(a)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAsset(a.id)}
                      className="rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      移除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 新增/編輯帳戶 Modal */}
      {accModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setAccModalOpen(false)}
        >
          <form
            onSubmit={handleSaveAccount}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{editingAccount ? '編輯帳戶' : '新增帳戶'}</h2>
              <button type="button" onClick={() => setAccModalOpen(false)} className="rounded-lg p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">帳戶名稱 *</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="例如：玉山薪轉戶" className="input-field text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">機構</label>
                <input value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="玉山銀行" className="input-field text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">類型</label>
                <select value={type} onChange={(e) => setType(e.target.value as AccountType)} className="input-field text-sm">
                  {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">幣別</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className="input-field text-sm">
                  <option value="TWD">TWD 新台幣</option>
                  <option value="USD">USD 美元</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">期初餘額</label>
                <input type="number" step="any" value={openingBalStr} onChange={(e) => setOpeningBalStr(e.target.value)} className="input-field text-sm tabular-nums" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">資金用途期限</label>
              <select value={horizon} onChange={(e) => setHorizon(e.target.value as Horizon)} className="input-field text-sm">
                {Object.entries(HORIZON_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeInNetWorth}
                onChange={(e) => setIncludeInNetWorth(e.target.checked)}
                className="h-4 w-4 rounded accent-teal-600"
              />
              計入總資產／淨資產（資產類別：{ACCOUNT_ASSET_CLASS_MAP[type]}）
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAccModalOpen(false)} className="btn-secondary">
                取消
              </button>
              <button type="submit" className="btn-primary">
                儲存
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 餘額調整 Modal */}
      {adjustAcc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setAdjustAcc(null)}
        >
          <form
            onSubmit={handleBalanceAdjust}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h2 className="text-lg font-bold">餘額調整：{adjustAcc.name}</h2>
            <p className="text-xs text-slate-500">
              系統將自動新增一筆「餘額調整」交易（不計入月報收支），以保留對帳歷史。
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">實際餘額（{adjustAcc.currency}）</label>
              <input
                type="number"
                step="any"
                required
                value={targetActualBal}
                onChange={(e) => setTargetActualBal(e.target.value)}
                className="input-field text-lg font-bold tabular-nums"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdjustAcc(null)} className="btn-secondary">
                取消
              </button>
              <button type="submit" className="btn-primary">
                確認調整
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 手動估值資產 Modal */}
      {assetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setAssetModalOpen(false)}
        >
          <form
            onSubmit={handleSaveAsset}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h2 className="text-lg font-bold">{editingAsset ? '編輯手動估值資產' : '新增手動估值資產'}</h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">資產名稱 *</label>
              <input value={assetName} onChange={(e) => setAssetName(e.target.value)} required placeholder="例如：儲蓄型保單" className="input-field text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">資產類型</label>
                <select value={assetType} onChange={(e) => setAssetType(e.target.value as ManualAsset['type'])} className="input-field text-sm">
                  <option value="property">不動產</option>
                  <option value="insurance">儲蓄型保險</option>
                  <option value="other">其他</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">配置歸類</label>
                <select value={assetClass} onChange={(e) => setAssetClass(e.target.value as AssetClass)} className="input-field text-sm">
                  <option value="realEstate">不動產</option>
                  <option value="cash">現金 / 存款</option>
                  <option value="stock">股票 / ETF</option>
                  <option value="bond">債券 / 基金</option>
                  <option value="other">其他資產</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">估值金額</label>
                <input type="number" step="any" required value={assetValueStr} onChange={(e) => setAssetValueStr(e.target.value)} className="input-field text-sm tabular-nums" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">估值日期</label>
                <input type="date" value={assetValuedAt} onChange={(e) => setAssetValuedAt(e.target.value)} className="input-field text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">幣別</label>
                <select value={assetCurrency} onChange={(e) => setAssetCurrency(e.target.value as Currency)} className="input-field text-sm">
                  <option value="TWD">TWD</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">期限</label>
                <select value={assetHorizon} onChange={(e) => setAssetHorizon(e.target.value as Horizon)} className="input-field text-sm">
                  {Object.entries(HORIZON_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAssetModalOpen(false)} className="btn-secondary">
                取消
              </button>
              <button type="submit" className="btn-primary">
                儲存
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
