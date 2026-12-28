import dotone from '../../../../companies/dotone/config.json';
import { DEFAULT_CONFIG, parseConfig, toConfigFile, whyUnusable } from './app-config';
import { defaultSettings, settingsOf } from './card-settings';

describe('parseConfig', () => {
  let report: jasmine.Spy;
  beforeEach(() => (report = jasmine.createSpy()));
  const limits = (thresholds: unknown) => parseConfig({ thresholds }, report).thresholds;

  it('uses the defaults for an empty file', () => {
    expect(parseConfig({}, report)).toEqual(DEFAULT_CONFIG);
    expect(report).not.toHaveBeenCalled();
  });

  for (const raw of [null, [], 'config', 5]) {
    it(`uses the defaults and says so for ${JSON.stringify(raw)}`, () => {
      expect(parseConfig(raw, report)).toEqual(DEFAULT_CONFIG);
      expect(report).toHaveBeenCalled();
    });
  }

  it('takes every setting', () => {
    const config = parseConfig(
      {
        title: 'Our Wallboard',
        brand: { theme: 'nord', logo: 'assets/ours.svg', color: '#7c3aed', faces: 'initials' },
        apiBaseUrl: 'https://bff.example.com/api',
        paths: { queues: '/v2/queues' },
        pollIntervalMs: 5000,
        requestTimeoutMs: 20000,
        missedPollsBeforeStale: 5,
        attention: false,
        thresholds: { slaPercent: { warning: 90, critical: 70 } },
        board: { columns: [{ rows: ['sla'] }] },
        modules: { sla: { title: 'Service level' } },
      },
      report,
    );
    expect(config.title).toBe('Our Wallboard');
    expect(config.brand).toEqual({
      theme: 'nord',
      logo: 'assets/ours.svg',
      color: '#7c3aed',
      faces: 'initials',
    });
    expect(config.apiBaseUrl).toBe('https://bff.example.com/api');
    expect(config.paths).toEqual({ ...DEFAULT_CONFIG.paths, queues: '/v2/queues' });
    expect(config.pollIntervalMs).toBe(5000);
    expect(config.requestTimeoutMs).toBe(20000);
    expect(config.missedPollsBeforeStale).toBe(5);
    expect(config.attention).toBeFalse();
    expect(config.thresholds).toEqual({
      ...DEFAULT_CONFIG.thresholds,
      slaPercent: { warning: 90, critical: 70 },
    });
    expect(config.board).toEqual({ columns: [{ width: 1, rows: [['sla']] }] });
    expect(settingsOf(config.modules, 'sla').title).toBe('Service level');
    expect(report).not.toHaveBeenCalled();
  });

  it('switches something on or off only for true and false', () => {
    expect(parseConfig({ attention: 'no' }, report).attention).toBeTrue();
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('says so when a setting is misspelled', () => {
    parseConfig({ apiBaseURL: '/api' }, report);
    expect(report.calls.first().args[0]).toContain('apiBaseURL is not known');
  });

  // 3 instead of 3000 would flood the backend with requests.
  // So would more than a browser can count to, because it doesn't wait at all then.
  for (const pollIntervalMs of [3, 499, -50, 1000.5, 2 ** 31, NaN, Infinity, '3000', null]) {
    it(`does not poll every ${pollIntervalMs} ms (${typeof pollIntervalMs})`, () => {
      expect(parseConfig({ pollIntervalMs }, report).pollIntervalMs).toBe(3000);
      expect(report).toHaveBeenCalledTimes(1);
    });
  }

  it('polls as often and as seldom as the limits allow', () => {
    expect(parseConfig({ pollIntervalMs: 500 }, report).pollIntervalMs).toBe(500);
    expect(parseConfig({ pollIntervalMs: 2147483647 }, report).pollIntervalMs).toBe(2147483647);
    expect(report).not.toHaveBeenCalled();
  });

  it('refuses times and counts that would break the board', () => {
    const wrong = { requestTimeoutMs: 8, missedPollsBeforeStale: 0, paths: { queue: '/q' } };
    expect(parseConfig(wrong, report)).toEqual(DEFAULT_CONFIG);
    expect(report).toHaveBeenCalledTimes(3);
    expect(report).toHaveBeenCalledWith(jasmine.stringContaining('paths.queue is not known'));
  });

  it('uses the default address and title for empty ones', () => {
    const config = parseConfig({ apiBaseUrl: ' ', title: '' }, report);
    expect(config.apiBaseUrl).toBe(DEFAULT_CONFIG.apiBaseUrl);
    expect(config.title).toBe(DEFAULT_CONFIG.title);
    expect(report).toHaveBeenCalledTimes(2);
  });

  it('keeps the default of the side that a limit leaves out', () => {
    expect(limits({ slaPercent: { warning: 92 } }).slaPercent).toEqual({
      warning: 92,
      critical: DEFAULT_CONFIG.thresholds.slaPercent.critical,
    });
  });

  it('uses the default for a limit that is not a number from 0', () => {
    const { avgWaitSeconds } = limits({ avgWaitSeconds: { warning: NaN, critical: -10 } });
    expect(avgWaitSeconds).toEqual(DEFAULT_CONFIG.thresholds.avgWaitSeconds);
    expect(report).toHaveBeenCalledTimes(2);
  });

  // Used as they are, these would turn every green on the board into a red.
  it('uses the default for limits that are the wrong way round', () => {
    const parsed = limits({
      slaPercent: { warning: 50, critical: 80 }, // low is bad
      avgWaitSeconds: { warning: 60, critical: 30 }, // high is bad
    });
    expect(parsed).toEqual(DEFAULT_CONFIG.thresholds);
    expect(report).toHaveBeenCalledTimes(2);
  });

  it('takes the same number for both sides, which means no amber', () => {
    const same = { warning: 45, critical: 45 };
    expect(limits({ avgWaitSeconds: same, slaPercent: same })).toEqual({
      ...DEFAULT_CONFIG.thresholds,
      avgWaitSeconds: same,
      slaPercent: same,
    });
    expect(report).not.toHaveBeenCalled();
  });
});

describe('whyUnusable', () => {
  it('has nothing against a file with mistakes in it', () => {
    for (const file of [{}, { title: 5 }, { board: { columns: [{ rows: ['sla', 'slaa'] }] } }]) {
      expect(whyUnusable(file)).withContext(JSON.stringify(file)).toBeUndefined();
    }
  });

  it('says why nothing is left of a file', () => {
    for (const file of [null, [], 'config', 5]) {
      expect(whyUnusable(file)).withContext(JSON.stringify(file)).toContain('an object');
    }
    for (const board of [null, 'sla', {}, { columns: [] }, { columns: [{ rows: ['slaa'] }] }]) {
      expect(whyUnusable({ board })).withContext(JSON.stringify(board)).toContain('no modules');
    }
  });
});

describe('toConfigFile', () => {
  const throughAFile = (config: object) =>
    parseConfig(JSON.parse(JSON.stringify(config)), (problem) => fail(problem));

  it('writes a file that gives the same config again', () => {
    const config = parseConfig(dotone, fail);
    config.attention = false;
    config.paths = { ...config.paths, agents: '/people' };
    config.requestTimeoutMs = 20000;
    config.missedPollsBeforeStale = 5;
    config.thresholds = { ...config.thresholds, csatScore: { warning: 4.5, critical: 4 } };
    config.brand = { theme: 'nord', logo: 'assets/ours.svg', color: '#7c3aed', faces: 'initials' };
    config.board.columns[0].rows.push(['queues:vip']);
    const usual = defaultSettings('queues');
    config.modules = {
      ...config.modules,
      queues: {
        ...usual,
        title: 'Lines',
        fields: ['sla', 'ready'],
        labels: { ...usual.labels, 'talk-time': 'Handle time' },
      },
      'queues:vip': {
        ...usual,
        choices: { view: 'table' },
        only: ['VIP'],
        limits: { callsWaiting: { warning: 1, critical: 2 } },
      },
    };
    expect(throughAFile(toConfigFile(config))).toEqual(config);
  });

  it('leaves out everything that is as usual', () => {
    const file = JSON.parse(JSON.stringify(toConfigFile(DEFAULT_CONFIG)));
    expect(Object.keys(file)).toEqual(['title', 'apiBaseUrl', 'pollIntervalMs', 'board']);
  });

  // It can't be put back on the board, so nobody would ever find its settings again.
  it('forgets an extra card that is no longer on the board, but not a module', () => {
    const settings = { ...defaultSettings('queues'), title: 'VIP' };
    const modules = { 'queues:vip': settings, 'call-totals': { ...settings, title: 'All' } };
    const { modules: written } = JSON.parse(
      JSON.stringify(toConfigFile({ ...DEFAULT_CONFIG, modules })),
    );
    expect(Object.keys(written)).toEqual(['call-totals']);
  });

  it('gives back the file of DotOne', () => {
    expect(JSON.parse(JSON.stringify(toConfigFile(parseConfig(dotone, fail))))).toEqual(dotone);
  });

  it('leaves out a column without modules', () => {
    const board = {
      columns: [
        { width: 1, rows: [['sla' as const]] },
        { width: 1, rows: [] },
      ],
    };
    expect(throughAFile(toConfigFile({ ...DEFAULT_CONFIG, board })).board.columns.length).toBe(1);
  });
});

// The files in companies/ are checked by `npm run companies:check`.
describe('the config file of this repository', () => {
  it('ships a config.json with the default limits and board', async () => {
    const file = await (await fetch('/assets/config.json')).json();
    const config = parseConfig(file, fail);
    expect(config).toEqual({ ...DEFAULT_CONFIG, title: config.title });
  });
});
