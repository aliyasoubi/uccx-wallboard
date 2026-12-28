import { mapServiceMetrics } from './service-metrics';

describe('mapServiceMetrics', () => {
  it('maps sla/csat/fcr to their domain fields', () => {
    const metrics = mapServiceMetrics({ sla: 94.6, csat: 4.6, fcr: 79.8 });
    expect(metrics).toEqual({ slaPercent: 94.6, csatScore: 4.6, fcrPercent: 79.8 });
  });

  it('has no scores before the first call of the day', () => {
    const none = { sla: null, csat: null, fcr: null } as never;
    expect(mapServiceMetrics(none)).toEqual({
      slaPercent: null,
      csatScore: null,
      fcrPercent: null,
    });
  });

  it('does without FCR, which is provisional, but not without the others', () => {
    const withoutFcr = { sla: 94.6, csat: 4.6 } as never;
    expect(mapServiceMetrics(withoutFcr).fcrPercent).toBeNull();
    expect(() => mapServiceMetrics({ fcr: 79.8 } as never)).toThrowError(/"sla"/);
  });
});
