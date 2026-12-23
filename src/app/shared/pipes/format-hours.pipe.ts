import { formatNumber } from '@angular/common';
import { Pipe, PipeTransform } from '@angular/core';

// Seconds as whole hours ("3,842h"), or minutes under an hour. For totals so long
// that the minutes and seconds of FormatDurationPipe would say nothing.
@Pipe({ name: 'formatHours' })
export class FormatHoursPipe implements PipeTransform {
  transform(totalSeconds: number | null | undefined): string {
    if (totalSeconds == null || !Number.isFinite(totalSeconds)) return '—';
    const minutes = Math.floor(Math.max(0, totalSeconds) / 60);
    return minutes < 60
      ? `${minutes}m`
      : `${formatNumber(Math.floor(minutes / 60), 'en-US', '1.0-0')}h`;
  }
}
