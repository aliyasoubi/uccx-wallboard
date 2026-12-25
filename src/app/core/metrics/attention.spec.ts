import { boardData, buildCard, buildQueue } from '../../testing';
import { Card } from '../config/card';
import { BoardData } from '../data-access/resources';
import { findAttention, Flag } from './attention';

describe('findAttention', () => {
  const words = (flags: Flag[]) =>
    flags.map(({ place, measure }) => `${place}: ${measure.label} ${measure.value}`);
  const find = (cards: Card[], changes: Partial<BoardData>) => {
    const { now, today } = findAttention(cards, { ...boardData, ...changes });
    return { now: words(now), today: words(today) };
  };
  const queue = (name: string, callsWaiting: number, currentWaitSeconds = 0) =>
    buildQueue({ name, callsWaiting, currentWaitSeconds });

  it('finds nothing on a good day, and nothing before there is data', () => {
    const cards = [buildCard('queues'), buildCard('calls-summary'), buildCard('sla')];
    expect(find(cards, {})).toEqual({ now: [], today: [] });
    expect(findAttention(cards, {})).toEqual({ now: [], today: [] });
  });

  it('lists what is wrong now, the worst first, and whose it is', () => {
    const queues = [queue('Sales', 3), queue('Support', 7, 60), queue('VIP', 13)];
    expect(find([buildCard('queues')], { queues }).now).toEqual([
      'VIP: In queue 13', // more than twice the red limit
      'Support: In queue 7',
      'Sales: In queue 3',
      'Support: Current wait 1:00',
    ]);
  });

  // Nobody can still do something about it, so it must not look as if.
  it('keeps the results of the day apart', () => {
    const serviceMetrics = { slaPercent: 40, csatScore: 3.9, fcrPercent: 90 };
    const found = find([buildCard('csat'), buildCard('sla'), buildCard('queues')], {
      serviceMetrics,
      queues: [queue('Sales', 3)],
    });
    expect(found.now).toEqual(['Sales: In queue 3']);
    expect(found.today).toEqual(['All calls: SLA 40.0%', 'All calls: CSAT 3.9']);
  });

  it('only knows what is on the board', () => {
    const queues = [queue('Sales', 9), queue('VIP', 9)];
    const vip = buildCard('queues', { settings: { only: ['VIP'], fields: ['in-queue'] } });
    expect(find([vip], { queues }).now).toEqual(['VIP: In queue 9']);
    expect(find([buildCard('sla')], { queues }).now).toEqual([]);
  });

  it('names a number once, with the strictest limit, although two cards show it', () => {
    const strict = { callsWaiting: { warning: 1, critical: 2 } };
    const labels = { ...buildCard('queues').settings.labels, 'in-queue': 'Waiting' };
    const cards = [
      buildCard('queues'),
      buildCard('queues:vip', { settings: { only: ['VIP'], limits: strict, labels } }),
    ];
    const { now } = findAttention(cards, { queues: [queue('VIP', 3), queue('Sales', 3)] });
    expect(words(now)).toEqual(['VIP: Waiting 3', 'Sales: In queue 3']);
    expect(now[0].measure.severity).toBe('critical');
  });

  // Whoever runs because of it, would run because of something that is long over.
  it('ignores numbers that are out of date', () => {
    const status = { freshness: 'stale', lastUpdated: new Date() } as const;
    const old = buildCard('queues', { status });
    expect(find([old], { queues: [queue('Sales', 9)] }).now).toEqual([]);
  });
});
