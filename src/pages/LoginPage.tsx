import { Navigate } from 'react-router-dom';
import { EyeOff, Lock, ShieldCheck, TrendingUp, AlertCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { OFFICIAL_NOTICE_TEXT } from '../lib/constants';
import { activeProjectId } from '../lib/firebase';

export default function LoginPage() {
  const { user, isDemo, signInWithGoogle, enterDemoMode, authError, clearAuthError } = useAuth();

  if (user || isDemo) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-md">
            <TrendingUp className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            WealthNote 個人資產管理
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            免費、無廣告、隱私優先的記帳與投資配置工具
          </p>
        </div>

        <div className="card space-y-5">
          <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
              <p>
                <strong>只屬於您自己：</strong>資料存放於您的 Firebase 私人空間，僅限本人 Google 帳號讀寫，無公開頁面。
              </p>
            </div>
            <div className="flex items-start gap-3">
              <EyeOff className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
              <p>
                <strong>零廣告、零追蹤：</strong>不嵌入任何廣告 SDK、導購連結或第三方分析腳本。
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
              <p>
                <strong>可追溯、不碰金流：</strong>投資報酬全由交易紀錄計算，絕不要求輸入網銀或券商密碼。
              </p>
            </div>
          </div>

          {authError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">
                <p>{authError}</p>
                <button type="button" onClick={clearAuthError} className="mt-1 underline">
                  關閉訊息
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="btn-primary w-full py-3 text-base"
            >
              使用 Google 帳號登入
            </button>
            <button
              type="button"
              onClick={enterDemoMode}
              className="btn-secondary w-full py-2.5 text-sm"
            >
              先用本機範例資料體驗（不上傳雲端）
            </button>
          </div>

          <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
            <p className="font-semibold text-slate-700 dark:text-slate-300">
              個人資料保護法告知事項
            </p>
            <p className="mt-1">
              登入即代表您同意本系統僅蒐集您的 Google 顯示名稱與您自行輸入之帳務資料，用於個人記帳、資產配置與投資績效計算；您隨時可於「設定」匯出全部資料或一鍵刪除帳號及所有雲端資料。
            </p>
            <p className="mt-1 font-mono text-[11px] opacity-80">
              Firebase 專案：{activeProjectId}
            </p>
          </div>
        </div>

        <p className="text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {OFFICIAL_NOTICE_TEXT}
        </p>
      </div>
    </div>
  );
}
