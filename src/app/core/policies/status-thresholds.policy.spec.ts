import {
  DEFAULT_STATUS_THRESHOLDS,
  inOrder,
  LIMIT_NAMES,
  severityOf,
} from './status-thresholds.policy';

describe('severityOf', () => {
  it('turns amber and red from a limit on when a high value is the problem', () => {
    const limits = { warning: 30, critical: 60 };
    const severity = (value: number) => severityOf('avgWaitSeconds', value, limits);
    expect([0, 29, 30, 45, 60, 999].map(severity)).toEqual([
      'normal',
      'normal',
      'warning',
      'warning',
      'critical',
      'critical',
    ]);
  });

  it('turns amber and red down from a limit when a low value is the problem', () => {
    const limits = { warning: 80, critical: 50 };
    const severity = (value: number) => severityOf('slaPercent', value, limits);
    expect([95, 81, 80, 65, 50, 0].map(severity)).toEqual([
      'normal',
      'normal',
      'warning',
      'warning',
      'critical',
      'critical',
    ]);
  });

  it('has no amber when both limits are the same', () => {
    const same = { warning: 45, critical: 45 };
    expect(severityOf('avgWaitSeconds', 45, same)).toBe('critical');
    expect(severityOf('slaPercent', 45, same)).toBe('critical');
  });

  // `null <= 50` is true in JavaScript, which once painted a missing SLA red.
  it('treats a missing reading as normal in both directions: unknown is not bad', () => {
    for (const missing of [null, undefined, NaN, Infinity]) {
      for (const name of LIMIT_NAMES) {
        expect(severityOf(name, missing, DEFAULT_STATUS_THRESHOLDS[name])).toBe('normal');
      }
    }
  });
});

describe('the default limits', () => {
  it('are the right way round', () => {
    for (const name of LIMIT_NAMES) {
      expect(inOrder(name, DEFAULT_STATUS_THRESHOLDS[name])).withContext(name).toBeTrue();
    }
  });
});
