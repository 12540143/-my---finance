import { X, Calculator } from 'lucide-react';
import { FormulaExplanation } from '../types/finance';

interface FormulaModalProps {
  explanation: FormulaExplanation | null;
  onClose: () => void;
}

export function FormulaModal({ explanation, onClose }: FormulaModalProps) {
  if (!explanation) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="formula-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h2 id="formula-title" className="text-lg font-bold">
                {explanation.title}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                目前數值：<span className="font-semibold tabular-nums text-slate-900 dark:text-white">{explanation.valueText}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="關閉"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm">
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              計算公式
            </p>
            <p className="mt-1 font-mono text-sm text-slate-800 dark:text-slate-100">
              {explanation.formula}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              代入計算
            </p>
            <p className="mt-1 whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              {explanation.substitution}
            </p>
          </div>

          {explanation.sources.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                資料來源與明細
              </p>
              <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                {explanation.sources.map((s, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                    <span className="truncate text-slate-600 dark:text-slate-300">{s.label}</span>
                    <span className="shrink-0 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {s.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {explanation.note && (
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {explanation.note}
            </p>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <button type="button" onClick={onClose} className="btn-primary">
            了解
          </button>
        </div>
      </div>
    </div>
  );
}
