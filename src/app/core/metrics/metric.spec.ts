import { boardData, buildQueue } from '../../testing';
import { BoardData } from '../data-access/resources';
import { Queue } from '../models';
import { DEFAULT_STATUS_THRESHOLDS, StatusThresholds } from '../policies/status-thresholds.policy';
import { CALLS } from './call-metrics';
import { Measure, measure, Metric, worstNow } from './metric';
import { QUEUE_FIELDS } from './queue-metrics';

const of = (
  field: keyof typeof QUEUE_FIELDS,
  changes: object,
  limits?: Partial<StatusThresholds>,
) =>
  measure<Queue>(field, QUEUE_FIELDS[field], buildQueue(changes), 'Label', {
    ...DEFAULT_STATUS_THRESHOLDS,
    ...limits,
  });

describe('measure', () => {
  it('has the number, as a number and as text', () => {
    expect(of('current-wait', { currentWaitSeconds: 61 })).toEqual(
      jasmine.objectContaining({
        field: 'current-wait',
        label: 'Label',
        reading: 61,
        value: '1:01',
      }),
    );
  });

  it('has the share of a part, for its bar and as a percentage', () => {
    const handled = of('handled', { totalCalls: 200, handledCalls: 150 });
    expect([handled.value, handled.percent, handled.share]).toEqual(['150', '75%', 0.75]);
    // A percentage is a share already, and doesn't say so twice.
    const sla = of('sla', { slaPercent: 90 });
    expect([sla.value, sla.percent, sla.share]).toEqual(['90.0%', undefined, 0.9]);
    expect(of('ready', {}).share).toBeUndefined();
  });

  // Before the first call of the day. An empty bar would claim a real 0%.
  it('has no share of nothing, but keeps its space', () => {
    const handled = of('handled', { totalCalls: 0, handledCalls: 0 });
    expect([handled.value, handled.percent, handled.share]).toEqual(['0', undefined, undefined]);
    expect(handled.isPart).toBeTrue();
  });

  it('keeps a share between 0 and 1, whatever the backend counts', () => {
    expect(of('handled', { totalCalls: 10, handledCalls: 12 }).share).toBe(1);
    expect(of('handled', { totalCalls: 10, handledCalls: -1 }).share).toBe(0);
  });

  // Once shown as "NaN:NaN", "NaN%" and a red "--%".
  it('has a dash and no color for everything that is missing', () => {
    for (const missing of [null, undefined, NaN]) {
      const empty = Object.fromEntries(Object.keys(buildQueue()).map((key) => [key, missing]));
      for (const field of Object.keys(QUEUE_FIELDS) as (keyof typeof QUEUE_FIELDS)[]) {
        const changes = { ...empty, agentStates: { ready: missing } };
        const { value, severity, share, reading } = of(field, changes);
        expect([value, severity, share, reading]).toEqual(['—', 'normal', undefined, undefined]);
      }
    }
  });

  it('judges a number by the limits it is given', () => {
    const limits = { callsWaiting: { warning: 1, critical: 2 } };
    expect(of('in-queue', { callsWaiting: 2 }).severity).toBe('normal');
    expect(of('in-queue', { callsWaiting: 2 }, limits).severity).toBe('critical');
  });

  it('judges abandoned calls by their share of all calls', () => {
    const severity = (abandonedCalls: number) =>
      of('abandons', { totalCalls: 500, abandonedCalls }).severity;
    expect([17, 30, 60].map(severity)).toEqual(['normal', 'warning', 'critical']);
  });

  // An amber "5%" right above a "5%" that is fine would look like a mistake.
  it('judges a number as it shows, not by decimals that nobody sees', () => {
    const abandons = [44, 46, 52].map((abandonedCalls) =>
      of('abandons', { totalCalls: 1000, abandonedCalls }),
    );
    expect(abandons.map(({ percent, severity }) => [percent, severity])).toEqual([
      ['4%', 'normal'],
      ['5%', 'warning'],
      ['5%', 'warning'],
    ]);
    const sla = [80.06, 80.04, 80, 50.04].map((slaPercent) => of('sla', { slaPercent }));
    expect(sla.map(({ value, severity }) => [value, severity])).toEqual([
      ['80.1%', 'normal'],
      ['80.0%', 'warning'],
      ['80.0%', 'warning'],
      ['50.0%', 'critical'],
    ]);
    const waits = [44.97, 45].map((seconds) => of('current-wait', { currentWaitSeconds: seconds }));
    expect(waits.map(({ value, severity }) => [value, severity])).toEqual([
      ['0:44', 'normal'],
      ['0:45', 'warning'],
    ]);
  });

  it('is more urgent for every time that it reaches the red limit, in steps', () => {
    const urgency = (callsWaiting: number) => of('in-queue', { callsWaiting }).urgency;
    // 3 is amber and 6 is red.
    expect([2, 3, 5, 6, 11, 12, 18].map(urgency)).toEqual([0, 1, 1, 2, 2, 3, 4]);
    // For a low number there is no "twice as bad".
    expect(of('sla', { slaPercent: 1 }).urgency).toBe(2);
    const always = { callsWaiting: { warning: 0, critical: 0 } };
    expect(of('in-queue', { callsWaiting: 9 }, always).urgency).toBe(2);
  });
});

describe('worstNow', () => {
  const flagged = (now: boolean, urgency: number) =>
    ({ now, urgency, severity: urgency > 1 ? 'critical' : 'warning' }) as Measure;

  it('is the worst that someone can still do something about', () => {
    const measures = [flagged(true, 1), flagged(false, 5), flagged(true, 3)];
    expect(worstNow(measures).urgency).toBe(3);
    expect(worstNow([flagged(false, 5)])).toEqual({ severity: 'normal', urgency: 0 });
    expect(worstNow([])).toEqual({ severity: 'normal', urgency: 0 });
  });
});

// A number that is connected to the wrong one of the backend's would fail here.
describe('CALLS', () => {
  const expected: Record<keyof typeof CALLS, string> = {
    incoming: '500',
    outbound: '80',
    answered: '483',
    abandoned: '17',
    'calls-in-queue': '1',
    awd: '0:20',
    aht: '1:40',
    sla: '94.6%',
    csat: '4.6',
    fcr: '85.0%',
    'total-inbound': '114,795',
    'total-outbound': '69,866',
    'total-talk-in': '3,842h',
    'total-talk-out': '1,401h',
  };

  for (const [name, value] of Object.entries(expected)) {
    const metric: Metric<Partial<BoardData>> = CALLS[name as keyof typeof CALLS];
    const show = (data: Partial<BoardData>) =>
      measure(name, metric, data, metric.label, DEFAULT_STATUS_THRESHOLDS);

    it(`shows ${metric.label} as ${value}, and a dash before there is data`, () => {
      expect(show(boardData).value).toBe(value);
      expect(show({}).value).toBe('—');
    });

    it(`needs just the data that ${name} says it uses`, () => {
      expect(show({ ...boardData, [metric.uses!]: undefined }).value).toBe('—');
    });
  }
});

describe('QUEUE_FIELDS', () => {
  const expected: Record<keyof typeof QUEUE_FIELDS, string> = {
    'in-queue': '2',
    'current-wait': '0:28',
    ready: '5',
    sla: '96.1%',
    abandons: '5',
    handled: '205',
    inbound: '210',
    'longest-wait': '1:14',
    'talk-time': '4:52',
  };

  for (const [name, value] of Object.entries(expected)) {
    it(`shows ${name} as ${value}`, () => {
      expect(of(name as keyof typeof QUEUE_FIELDS, {}).value).toBe(value);
    });
  }
});
