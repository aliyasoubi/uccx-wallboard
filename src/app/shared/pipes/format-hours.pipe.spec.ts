import { FormatHoursPipe } from './format-hours.pipe';

describe('FormatHoursPipe', () => {
  const pipe = new FormatHoursPipe();
  const cases: [number | null | undefined, string][] = [
    [13833946, '3,842h'],
    [3600, '1h'],
    [7199, '1h'],
    [3599, '59m'],
    [0, '0m'],
    [-5, '0m'],
    [null, '—'],
    [undefined, '—'],
    [NaN, '—'],
  ];
  for (const [seconds, text] of cases) {
    it(`shows ${seconds} seconds as ${text}`, () => expect(pipe.transform(seconds)).toBe(text));
  }
});
