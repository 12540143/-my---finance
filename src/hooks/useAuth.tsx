import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  deleteUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { clearDemoDataset, deleteAllUserData } from '../lib/dataService';

const DEMO_FLAG_KEY = 'wealthnote_is_demo';

interface AuthContextValue {
  user: User | null;
  isDemo: boolean;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: () => void;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isDemo, setIsDemo] = useState<boolean>(() => localStorage.getItem(DEMO_FLAG_KEY) === '1');
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        setIsDemo(false);
        localStorage.removeItem(DEMO_FLAG_KEY);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      localStorage.removeItem(DEMO_FLAG_KEY);
      setIsDemo(false);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          '目前網域尚未加入 Firebase Authentication 授權網域。請至 Firebase Console → Authentication → Settings → Authorized domains 新增，或先使用本機體驗模式。'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          '尚未啟用 Google 登入。請至 Firebase Console → Authentication → Sign-in method 啟用 Google，或先使用本機體驗模式。'
        );
      } else {
        setAuthError(`登入失敗：${(err as Error)?.message ?? '未知錯誤'}`);
      }
    }
  };

  const enterDemoMode = () => {
    setAuthError(null);
    localStorage.setItem(DEMO_FLAG_KEY, '1');
    setIsDemo(true);
  };

  const logout = async () => {
    if (isDemo) {
      localStorage.removeItem(DEMO_FLAG_KEY);
      setIsDemo(false);
      return;
    }
    await signOut(auth);
  };

  const deleteAccount = async () => {
    if (isDemo) {
      clearDemoDataset();
      localStorage.removeItem(DEMO_FLAG_KEY);
      setIsDemo(false);
      return;
    }
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    await deleteAllUserData(uid);
    try {
      await deleteUser(auth.currentUser);
    } catch {
      await signOut(auth);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isDemo,
        loading,
        authError,
        signInWithGoogle,
        enterDemoMode,
        logout,
        deleteAccount,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
