import { list, number, optionalText, provisional, reading, text } from './checks';

describe('checks of a response', () => {
  it('takes a list, also an empty one', () => {
    expect(list([], 'agents')).toEqual([]);
    expect(() => list({} as never, 'agents')).toThrowError('"agents" has to be a list, and is {}');
  });

  it('takes text only when there is some', () => {
    expect(text('Sales', 'name')).toBe('Sales');
    for (const value of ['', ' ', 5, null, undefined]) {
      expect(() => text(value as string, 'name'))
        .withContext(String(value))
        .toThrowError(/"name" has to be text/);
    }
  });

  it('takes text that can be left out, but nothing else in its place', () => {
    for (const value of ['', ' ', null, undefined]) expect(optionalText(value, 'x')).toBeNull();
    expect(optionalText('Break', 'x')).toBe('Break');
    expect(() => optionalText(5 as never, 'x')).toThrowError(/has to be text/);
  });

  it('takes a number, and 0 is one', () => {
    expect(number(0, 'totalCalls')).toBe(0);
    for (const value of ['5', NaN, Infinity, null, undefined]) {
      expect(() => number(value as number, 'totalCalls'))
        .withContext(String(value))
        .toThrowError(/"totalCalls" has to be a number/);
    }
  });

  it('takes an average that is not there yet, but not one that is left out', () => {
    expect(reading(0, 'sla')).toBe(0);
    expect(reading(null, 'sla')).toBeNull();
    expect(() => reading(undefined as never, 'sla')).toThrowError(/has to be a number/);
  });

  it('does without a provisional field, but not with something else in it', () => {
    expect(provisional(0, 'fcr')).toBe(0);
    expect(provisional(null, 'fcr')).toBeNull();
    expect(provisional(undefined, 'fcr')).toBeNull();
    expect(() => provisional('80' as never, 'fcr')).toThrowError(/has to be a number/);
  });
});
