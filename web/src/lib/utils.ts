export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-100';

export const labelClass = 'mb-1 block text-xs font-medium text-slate-500';

export const buttonPrimaryClass =
  'rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white transition-all duration-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50';

export const buttonSecondaryClass =
  'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600 transition-all duration-200 hover:bg-slate-50 hover:text-slate-900';

export function formatDate(value: string | undefined | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatSize(bytes: number | null | undefined): string {
  if (bytes == null) return '—';
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}
