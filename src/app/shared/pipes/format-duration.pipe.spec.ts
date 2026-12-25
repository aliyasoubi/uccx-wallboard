import { FormatDurationPipe } from './format-duration.pipe';

describe('FormatDurationPipe', () => {
  const show = (seconds: number | null | undefined) => new FormatDurationPipe().transform(seconds);

  it('writes seconds as a duration', () => {
    expect([0, 61, 3661].map(show)).toEqual(['0:00', '1:01', '1:01:01']);
  });

  it('shows a dash for a missing one, never NaN:NaN', () => {
    expect([null, undefined, NaN].map(show)).toEqual(['—', '—', '—']);
  });
});
