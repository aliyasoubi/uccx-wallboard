import { boardData, buildCard, buildQueue } from '../../testing';
import { FRESH_STATUS } from '../policies/freshness.policy';
import { DEFAULT_CONFIG } from '../config/app-config';
import { cardFor, itemsOf, measuresOf, resourcesOf, resourcesOn } from './card';
import { defaultSettings } from '../config/card-settings';
import { CardName } from '../config/modules';

describe('cardFor', () => {
  it('uses the limits of the company, except for the ones of the card', () => {
    const own = { callsWaiting: { warning: 1, critical: 2 } };
    const modules = { 'queues:vip': { ...defaultSettings('queues'), limits: own } };
    const config = { ...DEFAULT_CONFIG, modules };
    expect(cardFor('queues:vip', config, () => FRESH_STATUS).limits).toEqual({
      ...DEFAULT_CONFIG.thresholds,
      ...own,
    });
    expect(cardFor('queues', config, () => FRESH_STATUS).limits).toEqual(DEFAULT_CONFIG.thresholds);
  });

  it('asks how current its own data is, and nothing else', () => {
    const statusOf = jasmine.createSpy().and.returnValue(FRESH_STATUS);
    cardFor('sla', DEFAULT_CONFIG, statusOf);
    expect(statusOf).toHaveBeenCalledOnceWith(['serviceMetrics']);
  });
});

describe('measuresOf', () => {
  it('reads what a company chose, in its order and under its names', () => {
    const labels = { ...defaultSettings('kpi').labels, aht: 'Speed' };
    const card = buildCard('kpi', { settings: { fields: ['aht', 'fcr'], labels } });
    expect(measuresOf(card, boardData).map(({ label, value }) => [label, value])).toEqual([
      ['Speed', '1:40'],
      ['FCR', '85.0%'],
    ]);
  });

  it('has nothing for a field that is no number', () => {
    expect(measuresOf(buildCard('top-agents'), boardData)).toEqual([]);
  });
});

describe('itemsOf', () => {
  const data = { queues: ['Sales', 'VIP', 'Billing'].map((name) => buildQueue({ name })) };
  const names = (only: string[]) =>
    itemsOf(buildCard('queues', { settings: { only } }), data).map(({ name }) => name);

  it('gives all queues, or the ones a company chose in its order', () => {
    expect(names([])).toEqual(['Sales', 'VIP', 'Billing']);
    expect(names(['VIP', 'Closed today', 'Sales'])).toEqual(['VIP', 'Sales']);
  });

  it('is empty before there is data, and for a card without such parts', () => {
    expect(itemsOf(buildCard('queues'), {})).toEqual([]);
    expect(itemsOf(buildCard('sla'), data)).toEqual([]);
  });
});

describe('the data of a card', () => {
  it('is that of the fields that show', () => {
    expect(resourcesOf(buildCard('calls-summary'))).toEqual(['callSummary', 'outboundCalls']);
    const inbound = buildCard('calls-summary', { settings: { fields: ['incoming', 'answered'] } });
    expect(resourcesOf(inbound)).toEqual(['callSummary']);
  });

  it('is requested once for all cards on the board', () => {
    const rows: CardName[][] = [['sla', 'csat'], ['sla:2'], ['queues', 'queues:vip']];
    const board = { columns: [{ width: 1, rows }] };
    expect([...resourcesOn({ board, modules: {} })]).toEqual(['serviceMetrics', 'queues']);
  });
});
