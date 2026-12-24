import { ColorScheme, Currency } from '../types/finance';

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function currentMonthKey(dateIso = todayIso()): string {
  return dateIso.slice(0, 7);
}

export function previousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Convert user decimal input to integer smallest unit (TWD: 元, USD: 分). */
export function toMinorUnit(value: number, currency: Currency = 'TWD'): number {
  if (!Number.isFinite(value)) return 0;
  return currency === 'USD' ? Math.round(value * 100) : Math.round(value);
}

/** Convert integer smallest unit back to major unit for display. */
export function fromMinorUnit(amount: number, currency: Currency = 'TWD'): number {
  return currency === 'USD' ? amount / 100 : amount;
}

export function formatCurrency(
  amountMinor: number,
  currency: Currency = 'TWD',
  options?: { signed?: boolean; showCode?: boolean }
): string {
  const value = fromMinorUnit(amountMinor, currency);
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('zh-TW', {
    minimumFractionDigits: currency === 'USD' ? 2 : 0,
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  });
  const sign = value < 0 ? '-' : options?.signed && value > 0 ? '+' : '';
  const prefix = currency === 'USD' ? 'US$' : 'NT$';
  const suffix = options?.showCode ? ` ${currency}` : '';
  return `${sign}${prefix}${formatted}${suffix}`;
}

export function formatTwd(amount: number, signed = false): string {
  return formatCurrency(Math.round(amount), 'TWD', { signed });
}

export function formatPct(pct: number | null | undefined, digits = 2, signed = false): string {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return '—';
  const sign = pct > 0 && signed ? '+' : '';
  return `${sign}${pct.toFixed(digits)}%`;
}

export function formatNumber(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('zh-TW', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Return Tailwind text color class for positive / negative values based on user preference. */
export function pnlTextClass(value: number, colorScheme: ColorScheme): string {
  if (value === 0) return 'text-slate-600 dark:text-slate-300';
  const isGain = value > 0;
  if (colorScheme === 'tw') {
    return isGain ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400';
  }
  return isGain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400';
}

export function pnlHexColor(value: number, colorScheme: ColorScheme): string {
  if (value === 0) return '#64748b';
  if (colorScheme === 'tw') return value > 0 ? '#e11d48' : '#059669';
  return value > 0 ? '#059669' : '#e11d48';
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatShortDate(dateIso: string): string {
  const parts = dateIso.split('-');
  if (parts.length !== 3) return dateIso;
  return `${parts[1]}/${parts[2]}`;
}
