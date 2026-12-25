import { formatCount, formatDuration, formatHours, formatOneDecimal } from './format';

describe('format', () => {
  it('groups the digits of a large count, and shows no part of a call', () => {
    expect([0, 999, 114795, 12.6].map(formatCount)).toEqual(['0', '999', '114,795', '13']);
  });

  it('writes a duration as m:ss, and as h:mm:ss from an hour', () => {
    expect([0, 61, 133, 3599, 3600, 3661].map(formatDuration)).toEqual([
      '0:00',
      '1:01',
      '2:13',
      '59:59',
      '1:00:00',
      '1:01:01',
    ]);
  });

  it('has no negative clock and no parts of a second', () => {
    expect([-5, 61.9].map(formatDuration)).toEqual(['0:00', '1:01']);
  });

  it('writes long totals in hours, and minutes under an hour', () => {
    expect([13833946, 7199, 3600, 3599, 0, -5].map(formatHours)).toEqual([
      '3,842h',
      '1h',
      '1h',
      '59m',
      '0m',
      '0m',
    ]);
  });

  it('always has one decimal, so that a number keeps its width', () => {
    expect([85, 79.84, 4.6].map(formatOneDecimal)).toEqual(['85.0', '79.8', '4.6']);
  });
});
