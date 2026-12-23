import { Pipe, PipeTransform } from '@angular/core';

/** Shown for a duration that is missing. */
export const DURATION_PLACEHOLDER = '--:--';

/** Seconds as m:ss, or as h:mm:ss from an hour. */
export function formatDuration(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null || !Number.isFinite(totalSeconds)) return DURATION_PLACEHOLDER;
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** formatDuration() for templates. */
@Pipe({ name: 'formatDuration' })
export class FormatDurationPipe implements PipeTransform {
  transform(totalSeconds: number | null | undefined): string {
    return formatDuration(totalSeconds);
  }
}
