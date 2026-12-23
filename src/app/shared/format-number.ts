import { formatNumber } from '@angular/common';

type Reading = number | null | undefined;

const PLACEHOLDER = '—';

/** 114795 as "114,795". */
export function formatCount(value: Reading): string {
  return value == null || !Number.isFinite(value) ? PLACEHOLDER : formatNumber(value, 'en-US');
}

/** Seconds as "3,842h", or as "45m" under an hour. For totals too long for m:ss. */
export function formatHours(seconds: Reading): string {
  if (seconds == null || !Number.isFinite(seconds)) return PLACEHOLDER;
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  return minutes < 60 ? `${minutes}m` : `${formatCount(Math.floor(minutes / 60))}h`;
}
