import { formatNumber } from '@angular/common';

/** Shown for every number that is missing. */
export const MISSING = '—';

/** 114795 as "114,795". */
export function formatCount(value: number): string {
  return formatNumber(value, 'en-US', '1.0-0');
}

/** Always one decimal, so that a number doesn't change its width while it changes. */
export function formatOneDecimal(value: number): string {
  return value.toFixed(1);
}

/** Seconds as m:ss, or as h:mm:ss from an hour. */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const pad = (part: number) => part.toString().padStart(2, '0');
  const rest = pad(seconds % 60);
  return h > 0 ? `${h}:${pad(m)}:${rest}` : `${m}:${rest}`;
}

/** Seconds as "3,842h", or as "45m" under an hour. For totals too long for m:ss. */
export function formatHours(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  return minutes < 60 ? `${minutes}m` : `${formatCount(Math.floor(minutes / 60))}h`;
}
