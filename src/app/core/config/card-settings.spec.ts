import { DEFAULT_STATUS_THRESHOLDS } from '../policies/status-thresholds.policy';
import { DEFAULT_CONFIG } from './app-config';
import {
  defaultSettings,
  limitsIn,
  parseCardSettings,
  settingsOf,
  toCardSettingsFile,
} from './card-settings';

describe('parseCardSettings', () => {
  let report: jasmine.Spy;
  beforeEach(() => (report = jasmine.createSpy()));
  const parse = (raw: unknown) => parseCardSettings(raw, DEFAULT_STATUS_THRESHOLDS, report);
  const kpi = (raw: unknown) => settingsOf(parse({ kpi: raw }), 'kpi');
  const queues = (raw: unknown) => settingsOf(parse({ queues: raw }), 'queues');
  const problems = () => report.calls.allArgs().map(([problem]) => problem as string);

  for (const raw of [undefined, {}, { kpi: {} }]) {
    it(`uses the defaults for ${JSON.stringify(raw)}`, () => {
      expect(settingsOf(parse(raw), 'kpi')).toEqual(defaultSettings('kpi'));
      expect(report).not.toHaveBeenCalled();
    });
  }

  it('leaves an optional field out of the defaults', () => {
    expect(defaultSettings('kpi').fields).toEqual(['fcr', 'awd', 'aht']);
  });

  it('takes a title and fields, keeps their order, and leaves other cards alone', () => {
    const settings = parse({ kpi: { title: ' Today ', fields: ['calls-in-queue', 'awd'] } });
    expect(settingsOf(settings, 'kpi')).toEqual({
      ...defaultSettings('kpi'),
      title: 'Today',
      fields: ['calls-in-queue', 'awd'],
    });
    expect(settingsOf(settings, 'sla')).toEqual(defaultSettings('sla'));
    expect(report).not.toHaveBeenCalled();
  });

  it('leaves out an unknown field and says so, and shows no field twice', () => {
    expect(kpi({ fields: ['awd', 'awdd', 'awd'] }).fields).toEqual(['awd']);
    expect(problems()[0]).toContain('"awdd"');
  });

  for (const fields of [[], 'awd', ['nope'], null, 5]) {
    it(`uses the default fields for ${JSON.stringify(fields)}`, () => {
      expect(kpi({ fields })).toEqual(defaultSettings('kpi'));
      expect(report).toHaveBeenCalledTimes(1);
    });
  }

  for (const raw of [{ kpi: { title: 5 } }, { kpi: { title: ' ' } }, { kpi: null }, null, []]) {
    it(`uses the defaults and says so for ${JSON.stringify(raw)}`, () => {
      expect(settingsOf(parse(raw), 'kpi')).toEqual(defaultSettings('kpi'));
      expect(report).toHaveBeenCalledTimes(1);
    });
  }

  it('takes other names for fields, and keeps the usual name of the rest', () => {
    const { labels } = kpi({ labels: { aht: ' Speed ' } });
    expect(labels).toEqual({ ...defaultSettings('kpi').labels, aht: 'Speed' });
    expect(report).not.toHaveBeenCalled();
  });

  it('uses the usual name for one that is no text, and says so', () => {
    expect(kpi({ labels: { aht: 5, awd: ' ', ahtt: 'Speed' } })).toEqual(defaultSettings('kpi'));
    expect(problems().length).toBe(3);
    expect(problems()[0]).toContain('modules.kpi.labels.ahtt is not known');
  });

  it('takes one of the choices of a module, and the usual one instead of another', () => {
    expect(queues({}).choices).toEqual({ view: 'auto' });
    expect(queues({ view: 'table' }).choices).toEqual({ view: 'table' });
    expect(report).not.toHaveBeenCalled();

    expect(queues({ view: 'constructor' }).choices).toEqual({ view: 'auto' });
    expect(problems()[0]).toContain('modules.queues.view has to be one of auto, cards, table');
  });

  it('takes the queues to show, in their order, also ones that nobody knows yet', () => {
    expect(queues({ only: ['VIP', 'Sales', 'VIP'] }).only).toEqual(['VIP', 'Sales']);
    expect(report).not.toHaveBeenCalled();
    for (const only of [[], 'VIP', [5]]) expect(queues({ only }).only).toEqual([]);
    expect(report).toHaveBeenCalledTimes(3);
  });

  it('knows "only" just for cards that have several of something', () => {
    kpi({ only: ['VIP'] });
    expect(problems()[0]).toContain('modules.kpi.only is not known');
  });

  it('takes limits for one card, and the missing side from those of the company', () => {
    const company = { ...DEFAULT_STATUS_THRESHOLDS, callsWaiting: { warning: 5, critical: 20 } };
    const raw = { 'queues:vip': { limits: { callsWaiting: { warning: 1 } } } };
    const settings = settingsOf(parseCardSettings(raw, company, report), 'queues:vip');
    expect(settings.limits).toEqual({ callsWaiting: { warning: 1, critical: 20 } });
    expect(report).not.toHaveBeenCalled();
  });

  it('refuses a limit for something that is not on the card', () => {
    expect(kpi({ limits: { slaPercent: { warning: 90 } } }).limits).toEqual({});
    expect(problems()[0]).toContain('modules.kpi.limits.slaPercent is not known');
  });

  it('keeps the settings of two cards of the same module apart', () => {
    const settings = parse({ queues: { view: 'table' }, 'queues:vip': { title: 'VIP' } });
    expect(settingsOf(settings, 'queues').title).toBe('Queues');
    expect(settingsOf(settings, 'queues:vip')).toEqual({
      ...defaultSettings('queues'),
      title: 'VIP',
    });
  });

  it('says so when a card or a setting is misspelled', () => {
    parse({ kpis: {}, constructor: {}, 'kpi:a b': {}, kpi: { feilds: ['awd'] } });
    expect(problems().length).toBe(4);
    expect(problems()[0]).toContain('modules.kpis is not known');
    expect(problems()[3]).toContain('modules.kpi.feilds is not known');
  });
});

describe('toCardSettingsFile', () => {
  const write = (name: string, changes: object) => {
    const settings = { ...defaultSettings('queues'), ...changes };
    return JSON.parse(JSON.stringify(toCardSettingsFile({ [name]: settings }) ?? null));
  };

  it('leaves out what is as usual', () => {
    expect(toCardSettingsFile(DEFAULT_CONFIG.modules)).toBeUndefined();
    expect(write('queues', {})).toBeNull();
  });

  it('writes only what a company changed', () => {
    const { labels } = defaultSettings('queues');
    expect(write('queues', { labels: { ...labels, 'talk-time': 'Speed' } })).toEqual({
      queues: { labels: { 'talk-time': 'Speed' } },
    });
    const changes = { title: 'VIP', only: ['VIP'], choices: { view: 'cards' } };
    expect(write('queues:vip', changes)).toEqual({
      'queues:vip': { title: 'VIP', only: ['VIP'], view: 'cards' },
    });
  });

  it('takes a label that was cleared in the editor for the usual one', () => {
    const { labels } = defaultSettings('queues');
    expect(write('queues', { labels: { ...labels, sla: ' ' } })).toBeNull();
  });
});

describe('limitsIn', () => {
  it('lists each limit of the numbers on a card once', () => {
    expect(limitsIn('sla')).toEqual(['slaPercent']);
    expect(limitsIn('call-totals')).toEqual([]);
    expect(limitsIn('queues:vip').sort()).toEqual([
      'abandonedRatio',
      'callsWaiting',
      'currentWaitSeconds',
      'slaPercent',
    ]);
  });
});
