import dotone from '../../../../companies/dotone/config.json';
import { DEFAULT_CONFIG, parseConfig, toConfigFile } from './app-config';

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
        brand: { logo: 'assets/ours.svg', color: '#7c3aed' },
        apiBaseUrl: 'https://bff.example.com/api',
        pollIntervalMs: 5000,
        thresholds: { slaPercent: { warning: 90, critical: 70 } },
        board: { columns: [{ rows: ['sla'] }] },
        modules: { sla: { title: 'Service level' } },
      },
      report,
    );
    expect(config.title).toBe('Our Wallboard');
    expect(config.brand).toEqual({ logo: 'assets/ours.svg', color: '#7c3aed' });
    expect(config.apiBaseUrl).toBe('https://bff.example.com/api');
    expect(config.pollIntervalMs).toBe(5000);
    expect(config.thresholds).toEqual({
      ...DEFAULT_CONFIG.thresholds,
      slaPercent: { warning: 90, critical: 70 },
    });
    expect(config.board).toEqual({ columns: [{ width: 1, rows: [['sla']] }] });
    expect(config.modules.sla.title).toBe('Service level');
    expect(report).not.toHaveBeenCalled();
  });

  it('says so when a setting is misspelled', () => {
    parseConfig({ apiBaseURL: '/api' }, report);
    expect(report.calls.first().args[0]).toContain('apiBaseURL is not known');
  });

  // 3 instead of 3000 would flood the backend with requests.
  for (const pollIntervalMs of [3, 499, -50, NaN, '3000', null]) {
    it(`does not poll every ${JSON.stringify(pollIntervalMs)} ms`, () => {
      expect(parseConfig({ pollIntervalMs }, report).pollIntervalMs).toBe(3000);
      expect(report).toHaveBeenCalledTimes(1);
    });
  }

  it('polls as often as the minimum allows', () => {
    expect(parseConfig({ pollIntervalMs: 500 }, report).pollIntervalMs).toBe(500);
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

describe('toConfigFile', () => {
  const throughAFile = (config: object) =>
    parseConfig(JSON.parse(JSON.stringify(config)), (problem) => fail(problem));

  it('writes a file that gives the same config again', () => {
    const config = parseConfig(dotone, fail);
    config.thresholds = { ...config.thresholds, csatScore: { warning: 4.5, critical: 4 } };
    config.brand = { logo: 'assets/ours.svg', color: '#7c3aed' };
    const { queues } = config.modules;
    const labels = { ...queues.labels, 'talk-time': 'Handle time' };
    config.modules = {
      ...config.modules,
      queues: { title: 'Lines', fields: ['sla', 'ready'], labels },
    };
    expect(throughAFile(toConfigFile(config))).toEqual(config);
  });

  it('leaves out limits and modules that are as usual', () => {
    const file = JSON.parse(JSON.stringify(toConfigFile(DEFAULT_CONFIG)));
    expect(Object.keys(file)).toEqual(['title', 'apiBaseUrl', 'pollIntervalMs', 'board']);
  });

  it('writes only the names that a company changed', () => {
    const { kpi } = DEFAULT_CONFIG.modules;
    const write = (labels: Partial<typeof kpi.labels>) => {
      const modules = {
        ...DEFAULT_CONFIG.modules,
        kpi: { ...kpi, labels: { ...kpi.labels, ...labels } },
      };
      return JSON.parse(JSON.stringify(toConfigFile({ ...DEFAULT_CONFIG, modules }))).modules;
    };
    expect(write({ aht: 'Speed' })).toEqual({ kpi: { labels: { aht: 'Speed' } } });
    // Cleared in the editor.
    expect(write({ aht: ' ' })).toBeUndefined();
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

// A mistake in one of these would only show up on that company's wall.
describe('the config files in this repository', () => {
  // One line for each folder in companies/.
  for (const [company, file] of Object.entries({ dotone })) {
    it(`reads the file of ${company} without a problem`, () => {
      expect(parseConfig(file, fail)).toBeDefined();
    });
  }

  it('ships a config.json with the default limits and board', async () => {
    const file = await (await fetch('/assets/config.json')).json();
    const config = parseConfig(file, fail);
    expect(config).toEqual({ ...DEFAULT_CONFIG, title: config.title });
  });
});
