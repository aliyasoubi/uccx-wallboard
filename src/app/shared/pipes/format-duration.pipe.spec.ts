import { DURATION_PLACEHOLDER, FormatDurationPipe, formatDuration } from './format-duration.pipe';

describe('formatDuration', () => {
  it('formats under an hour as m:ss', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(61)).toBe('1:01');
    expect(formatDuration(133)).toBe('2:13');
    expect(formatDuration(3599)).toBe('59:59');
  });

  it('formats an hour or more as h:mm:ss', () => {
    expect(formatDuration(3600)).toBe('1:00:00');
    expect(formatDuration(3661)).toBe('1:01:01');
  });

  // The guard this whole function exists to centralize: QueueListComponent
  // previously duplicated the arithmetic without it and rendered "NaN:NaN"
  // on the wallboard whenever a backend duration field was absent.
  it('returns the placeholder for null, undefined, and NaN rather than NaN:NaN', () => {
    expect(formatDuration(null)).toBe(DURATION_PLACEHOLDER);
    expect(formatDuration(undefined)).toBe(DURATION_PLACEHOLDER);
    expect(formatDuration(NaN)).toBe(DURATION_PLACEHOLDER);
  });

  it('clamps negative durations to zero instead of rendering a negative clock', () => {
    expect(formatDuration(-5)).toBe('0:00');
  });

  it('truncates fractional seconds', () => {
    expect(formatDuration(61.9)).toBe('1:01');
  });
});

describe('FormatDurationPipe', () => {
  it('delegates to formatDuration so template and TypeScript call sites agree', () => {
    const pipe = new FormatDurationPipe();
    for (const input of [null, undefined, NaN, 0, 61, 3661, -5]) {
      expect(pipe.transform(input)).toBe(formatDuration(input));
    }
  });
});
