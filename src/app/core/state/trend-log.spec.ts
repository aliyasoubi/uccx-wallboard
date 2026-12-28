import { TREND_SPAN_MS } from '../models';
import { TrendLog } from './trend-log';

const KEY = 'trend-log-spec';
const SECOND = 1000;
const MINUTE = 60 * SECOND;

describe('TrendLog', () => {
  afterEach(() => localStorage.removeItem(KEY));

  const values = (log: TrendLog, sla: number, at: number) =>
    log.add({ sla }, at)['sla'].map((point) => point.value);

  it('has a point for every minute, and the latest number at the end', () => {
    const log = new TrendLog();
    expect(values(log, 90, 0)).toEqual([90]);
    expect(values(log, 91, 3 * SECOND)).toEqual([90, 91]);
    expect(values(log, 92, 6 * SECOND)).toEqual([90, 92]);
    expect(values(log, 93, MINUTE)).toEqual([90, 93]);
    expect(values(log, 94, MINUTE + 3 * SECOND)).toEqual([90, 93, 94]);
    expect(values(log, 95, MINUTE + 6 * SECOND)).toEqual([90, 93, 95]);
  });

  it('never has more than an hour, however often it is asked', () => {
    const log = new TrendLog();
    let trend = log.add({ sla: 0 }, 0)['sla'];
    for (let at = 0; at <= 3 * TREND_SPAN_MS; at += 5 * SECOND)
      trend = log.add({ sla: at }, at)['sla'];
    expect(trend.length).toBeLessThanOrEqual(62);
    expect(trend[0].at).toBeGreaterThanOrEqual(2 * TREND_SPAN_MS);
    expect(trend.at(-1)!.value).toBe(3 * TREND_SPAN_MS);
  });

  it('leaves out what is missing, without losing what there was', () => {
    const log = new TrendLog();
    log.add({ sla: 90, csat: 4 }, 0);
    const trends = log.add({ sla: null, csat: NaN }, MINUTE);
    expect(trends['sla'].length).toBe(1);
    expect(trends['csat'].length).toBe(1);
  });

  it('survives a refresh', () => {
    const before = new TrendLog(KEY);
    before.add({ sla: 90 }, 0);
    before.add({ sla: 80 }, 2 * MINUTE);
    expect(values(new TrendLog(KEY), 70, 3 * MINUTE)).toEqual([90, 80, 70]);
  });

  it('drops what it remembers after a longer break', () => {
    new TrendLog(KEY).add({ sla: 90 }, 0);
    expect(values(new TrendLog(KEY), 70, TREND_SPAN_MS + MINUTE)).toEqual([70]);
  });

  it('remembers nothing without a key', () => {
    const save = spyOn(Storage.prototype, 'setItem');
    new TrendLog().add({ sla: 90 }, 0);
    expect(save).not.toHaveBeenCalled();
  });

  for (const saved of [
    '5',
    '"text"',
    '[1]',
    '{"sla":5}',
    '{"sla":[null,{"at":"x"},{"value":1}]}',
  ]) {
    it(`starts again when ${saved} is in the storage`, () => {
      localStorage.setItem(KEY, saved);
      expect(values(new TrendLog(KEY), 90, 0)).toEqual([90]);
    });
  }
});
