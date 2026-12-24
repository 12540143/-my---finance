import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { Transaction, TransactionType } from '../types/finance';
import { useFinance } from '../hooks/useFinanceData';
import { fromMinorUnit, generateId, todayIso, toMinorUnit } from '../lib/format';

interface QuickAddModalProps {
  open: boolean;
  editingTx?: Transaction | null;
  onClose: () => void;
}

const TX_TYPE_TABS: { value: TransactionType; label: string }[] = [
  { value: 'expense', label: '支出' },
  { value: 'income', label: '收入' },
  { value: 'transfer', label: '轉帳' },
  { value: 'adjust', label: '餘額調整' },
];

export function QuickAddModal({ open, editingTx, onClose }: QuickAddModalProps) {
  const { dataset, upsertTransaction } = useFinance();
  const amountRef = useRef<HTMLInputElement>(null);

  const activeAccounts = useMemo(
    () => dataset.accounts.filter((a) => !a.archived),
    [dataset.accounts]
  );

  const defaultAccountId =
    dataset.profile.settings.lastUsedAccountId &&
    activeAccounts.some((a) => a.id === dataset.profile.settings.lastUsedAccountId)
      ? dataset.profile.settings.lastUsedAccountId
      : activeAccounts[0]?.id ?? '';

  const [type, setType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [tagsStr, setTagsStr] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const availableCategories = useMemo(() => {
    const kind = type === 'income' ? 'income' : 'expense';
    return dataset.categories
      .filter((c) => !c.archived && c.kind === kind)
      .sort((a, b) => a.order - b.order);
  }, [dataset.categories, type]);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingTx) {
      setType(editingTx.type);
      setAmountStr(String(fromMinorUnit(editingTx.amount, editingTx.currency)));
      setAccountId(editingTx.accountId);
      setToAccountId(editingTx.toAccountId ?? '');
      setCategoryId(editingTx.categoryId ?? '');
      setDate(editingTx.date);
      setNote(editingTx.note ?? '');
      setTagsStr(editingTx.tags?.join(', ') ?? '');
      setShowAdvanced(Boolean(editingTx.note || editingTx.tags?.length));
    } else {
      setType('expense');
      setAmountStr('');
      setAccountId(defaultAccountId);
      const other = activeAccounts.find((a) => a.id !== defaultAccountId);
      setToAccountId(other?.id ?? '');
      setCategoryId('');
      setDate(todayIso());
      setNote('');
      setTagsStr('');
      setShowAdvanced(false);
    }
    setTimeout(() => amountRef.current?.focus(), 60);
  }, [open, editingTx, defaultAccountId, activeAccounts]);

  useEffect(() => {
    if (type === 'expense' || type === 'income') {
      if (!availableCategories.some((c) => c.id === categoryId)) {
        setCategoryId(availableCategories[0]?.id ?? '');
      }
    }
  }, [type, availableCategories, categoryId]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (activeAccounts.length === 0) {
      setFormError('請先到「資產 → 帳戶」建立至少一個帳戶。');
      return;
    }

    const parsed = Number(amountStr);
    if (!Number.isFinite(parsed) || (type !== 'adjust' && parsed <= 0) || (type === 'adjust' && parsed === 0)) {
      setFormError(type === 'adjust' ? '請輸入非 0 的調整金額（可為負數）' : '請輸入大於 0 的金額');
      return;
    }

    const account = dataset.accounts.find((a) => a.id === accountId);
    if (!account) {
      setFormError('請選擇有效帳戶');
      return;
    }

    if (type === 'transfer') {
      if (!toAccountId || toAccountId === accountId) {
        setFormError('請選擇不同的轉入帳戶');
        return;
      }
    }

    if ((type === 'expense' || type === 'income') && !categoryId) {
      setFormError('請選擇分類');
      return;
    }

    const now = new Date().toISOString();
    const tx: Transaction = {
      id: editingTx?.id ?? generateId('tx'),
      type,
      amount: toMinorUnit(parsed, account.currency),
      currency: account.currency,
      accountId,
      ...(type === 'transfer' ? { toAccountId } : {}),
      ...(type === 'expense' || type === 'income' ? { categoryId } : {}),
      date,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(tagsStr.trim()
        ? {
            tags: tagsStr
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          }
        : {}),
      createdAt: editingTx?.createdAt ?? now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await upsertTransaction(tx);
      onClose();
    } catch (err) {
      setFormError(`儲存失敗：${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between">
          <h2 id="quick-add-title" className="text-lg font-bold">
            {editingTx ? '編輯交易' : '快速記帳'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="關閉"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 交易類型切換 */}
        <div className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {TX_TYPE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setType(tab.value)}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                type === tab.value
                  ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-900 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-4">
          {/* 必填 1: 金額 */}
          <div>
            <label htmlFor="qa-amount" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              金額 {type === 'adjust' ? '（負數表示減少）' : ''} *
            </label>
            <input
              ref={amountRef}
              id="qa-amount"
              type="number"
              inputMode="decimal"
              step="any"
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="0"
              className="input-field text-2xl font-bold tabular-nums"
            />
          </div>

          {/* 必填 2: 分類（支出/收入） */}
          {(type === 'expense' || type === 'income') && (
            <div>
              <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                分類 *
              </span>
              <div className="grid grid-cols-3 gap-2">
                {availableCategories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                        selected
                          ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-900/40 dark:text-teal-200'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 轉帳目標帳戶 */}
          {type === 'transfer' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  轉出帳戶
                </label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="input-field text-sm"
                >
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  轉入帳戶
                </label>
                <select
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="input-field text-sm"
                >
                  {activeAccounts
                    .filter((a) => a.id !== accountId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {/* 進階欄位預設收合（漸進揭露 N7） */}
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <span>
              日期 {date}・帳戶 {dataset.accounts.find((a) => a.id === accountId)?.name ?? '未選擇'}
              {note ? `・${note}` : ''}
            </span>
            {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showAdvanced && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qa-date" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    日期
                  </label>
                  <input
                    id="qa-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="input-field text-sm"
                  />
                </div>
                {type !== 'transfer' && (
                  <div>
                    <label htmlFor="qa-acc" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      帳戶
                    </label>
                    <select
                      id="qa-acc"
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="input-field text-sm"
                    >
                      {activeAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.currency})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div>
                <label htmlFor="qa-note" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  備註（選填）
                </label>
                <input
                  id="qa-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例如：午餐便當"
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label htmlFor="qa-tags" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  標籤（選填，以逗號分隔）
                </label>
                <input
                  id="qa-tags"
                  type="text"
                  value={tagsStr}
                  onChange={(e) => setTagsStr(e.target.value)}
                  placeholder="例如：出差, 可報帳"
                  className="input-field text-sm"
                />
              </div>
            </div>
          )}

          {formError && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
              {formError}
            </p>
          )}

          <button type="submit" disabled={saving} className="btn-primary w-full py-3 text-base">
            {saving ? '儲存中…' : editingTx ? '更新交易' : '儲存'}
          </button>
        </div>
      </form>
    </div>
  );
}
