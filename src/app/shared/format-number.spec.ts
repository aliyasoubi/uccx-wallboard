import { formatCount, formatHours } from './format-number';

describe('formatHours', () => {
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
    it(`shows ${seconds} seconds as ${text}`, () => expect(formatHours(seconds)).toBe(text));
  }
});

describe('formatCount', () => {
  it('groups the digits of a large number, and shows a dash for a missing one', () => {
    expect([114795, 0, null, undefined, NaN].map(formatCount)).toEqual([
      '114,795',
      '0',
      '—',
      '—',
      '—',
    ]);
  });
});
