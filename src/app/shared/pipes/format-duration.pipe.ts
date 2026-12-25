import { Pipe, PipeTransform } from '@angular/core';
import { formatDuration, MISSING } from '../../core/metrics/format';
import { isNumber, Reading } from '../../core/policies/status-thresholds.policy';

/** Seconds as m:ss, or a dash when they are missing. */
@Pipe({ name: 'formatDuration' })
export class FormatDurationPipe implements PipeTransform {
  transform(seconds: Reading): string {
    return isNumber(seconds) ? formatDuration(seconds) : MISSING;
  }
}
