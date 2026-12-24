import { CheckCircle2, Circle, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFinance } from '../hooks/useFinanceData';

export function OnboardingBanner({ onOpenQuickAdd }: { onOpenQuickAdd: () => void }) {
  const { dataset, updateSettings } = useFinance();
  if (dataset.profile.settings.onboardingDismissed) return null;

  const hasAccount = dataset.accounts.length > 0;
  const hasTx = dataset.transactions.length > 0;
  const hasTarget = dataset.allocationTarget.updatedAt !== '';

  if (hasAccount && hasTx && hasTarget) return null;

  const steps = [
    { done: hasAccount, label: '建立第一個帳戶', to: '/accounts' },
    { done: hasTx, label: '記下第一筆收支', action: onOpenQuickAdd },
    { done: hasTarget, label: '設定目標資產配置', to: '/allocation' },
  ];

  return (
    <div className="mb-5 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 dark:border-teal-800/60 dark:bg-teal-950/30">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-teal-900 dark:text-teal-200">
            歡迎使用 WealthNote，3 步開始管理資產
          </h3>
          <p className="mt-0.5 text-xs text-teal-700 dark:text-teal-300/80">
            資料預設只屬於您自己，隨時可跳過此引導。
          </p>
        </div>
        <button
          type="button"
          onClick={() => updateSettings({ onboardingDismissed: true })}
          className="rounded-lg p-1 text-teal-700 hover:bg-teal-100 dark:text-teal-300 dark:hover:bg-teal-900/50"
          aria-label="略過引導"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {steps.map((s, idx) =>
          s.to ? (
            <Link
              key={idx}
              to={s.to}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200"
            >
              {s.done ? (
                <CheckCircle2 className="h-4 w-4 text-teal-600" />
              ) : (
                <Circle className="h-4 w-4 text-slate-300" />
              )}
              {s.label}
            </Link>
          ) : (
            <button
              key={idx}
              type="button"
              onClick={s.action}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200"
            >
              {s.done ? (
                <CheckCircle2 className="h-4 w-4 text-teal-600" />
              ) : (
                <Circle className="h-4 w-4 text-slate-300" />
              )}
              {s.label}
            </button>
          )
        )}
      </div>
    </div>
  );
}
