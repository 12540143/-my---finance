import { useState } from 'react';
import { Archive, Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useFinance } from '../hooks/useFinanceData';
import {
  exportDatasetJson,
  exportTransactionsCsv,
  triggerDownload,
} from '../lib/dataService';
import { generateId, todayIso } from '../lib/format';
import { CategoryKind, ColorScheme, ThemeMode } from '../types/finance';

export default function SettingsPage() {
  const { isDemo, deleteAccount } = useAuth();
  const { dataset, upsertCategory, updateSettings, resetDemoData } = useFinance();

  const [newCatName, setNewCatName] = useState('');
  const [newCatKind, setNewCatKind] = useState<CategoryKind>('expense');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const usedCategoryIds = new Set(dataset.transactions.map((t) => t.categoryId).filter(Boolean));

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const sameKind = dataset.categories.filter((c) => c.kind === newCatKind);
    await upsertCategory({
      id: generateId('cat'),
      name: newCatName.trim(),
      kind: newCatKind,
      icon: 'tag',
      order: sameKind.length + 1,
      archived: false,
    });
    setNewCatName('');
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    setDeleting(true);
    try {
      await deleteAccount();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">設定與資料管理</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          外觀、損益配色、分類管理、匯出備份與帳號刪除（PRD N6）。
        </p>
      </div>

      {/* 顯示與配色 */}
      <section className="card space-y-4">
        <h2 className="text-base font-bold">顯示與偏好</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              深淺色主題
            </label>
            <select
              value={dataset.profile.settings.theme}
              onChange={(e) => updateSettings({ theme: e.target.value as ThemeMode })}
              className="input-field text-sm"
            >
              <option value="system">跟隨系統設定</option>
              <option value="light">淺色模式</option>
              <option value="dark">深色模式</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              損益漲跌色彩
            </label>
            <select
              value={dataset.profile.settings.colorScheme}
              onChange={(e) => updateSettings({ colorScheme: e.target.value as ColorScheme })}
              className="input-field text-sm"
            >
              <option value="tw">台股習慣（紅漲綠跌）</option>
              <option value="intl">國際習慣（綠漲紅跌）</option>
            </select>
          </div>
        </div>
      </section>

      {/* 分類管理 */}
      <section className="card space-y-4">
        <h2 className="text-base font-bold">收支分類管理</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          已使用的分類僅能封存以保留歷史紀錄，無法直接刪除。
        </p>

        <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2">
          <select
            value={newCatKind}
            onChange={(e) => setNewCatKind(e.target.value as CategoryKind)}
            className="input-field w-28 py-2 text-sm"
          >
            <option value="expense">支出</option>
            <option value="income">收入</option>
          </select>
          <input
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="輸入新分類名稱…"
            className="input-field flex-1 min-w-[160px] py-2 text-sm"
          />
          <button type="submit" className="btn-primary py-2">
            <Plus className="h-4 w-4" /> 新增
          </button>
        </form>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(['expense', 'income'] as CategoryKind[]).map((kind) => (
            <div key={kind}>
              <h3 className="mb-2 text-xs font-semibold text-slate-500">
                {kind === 'expense' ? '支出分類' : '收入分類'}
              </h3>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                {dataset.categories
                  .filter((c) => c.kind === kind)
                  .sort((a, b) => a.order - b.order)
                  .map((c) => (
                    <li
                      key={c.id}
                      className={`flex items-center justify-between px-3 py-2 text-sm ${c.archived ? 'opacity-50 line-through' : ''}`}
                    >
                      <span>
                        {c.name}
                        {usedCategoryIds.has(c.id) && (
                          <span className="ml-1.5 text-[11px] text-slate-400">使用中</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => upsertCategory({ ...c, archived: !c.archived })}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        title={c.archived ? '解除封存' : '封存'}
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* 資料匯出與備份 */}
      <section className="card space-y-4">
        <h2 className="text-base font-bold">匯出與備份（資料可攜權）</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `wealthnote-backup-${todayIso()}.json`,
                exportDatasetJson(dataset),
                'application/json'
              )
            }
            className="btn-secondary"
          >
            <Download className="h-4 w-4" /> 匯出完整 JSON 備份
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `wealthnote-transactions-${todayIso()}.csv`,
                exportTransactionsCsv(dataset),
                'text/csv;charset=utf-8'
              )
            }
            className="btn-secondary"
          >
            <Download className="h-4 w-4" /> 匯出交易 CSV
          </button>
          {isDemo && (
            <button type="button" onClick={resetDemoData} className="btn-secondary">
              <RotateCcw className="h-4 w-4" /> 重設範例資料
            </button>
          )}
        </div>
      </section>

      {/* 危險區域：一鍵刪除帳號及所有資料 */}
      <section className="card space-y-3 border-rose-200 dark:border-rose-900/60">
        <h2 className="text-base font-bold text-rose-700 dark:text-rose-400">
          刪除帳號與所有資料
        </h2>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {isDemo
            ? '這將清除本機瀏覽器中儲存的所有範例資料並返回登入頁。'
            : '此動作無法復原：將永久刪除您在 Firestore 的全部帳戶、交易、投資紀錄與設定，並嘗試移除帳號。'}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="輸入 DELETE 以確認"
            className="input-field w-48 py-2 text-sm"
          />
          <button
            type="button"
            disabled={deleteConfirmText !== 'DELETE' || deleting}
            onClick={handleDeleteAccount}
            className="btn-danger"
          >
            <Trash2 className="h-4 w-4" /> {deleting ? '刪除中…' : '一鍵刪除全部資料'}
          </button>
        </div>
      </section>
    </div>
  );
}
