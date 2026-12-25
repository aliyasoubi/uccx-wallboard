import { DEFAULT_MODULE_SETTINGS, parseModuleSettings } from './modules';

describe('parseModuleSettings', () => {
  let report: jasmine.Spy;
  beforeEach(() => (report = jasmine.createSpy()));

  for (const raw of [undefined, {}, { kpi: {} }]) {
    it(`uses the defaults for ${JSON.stringify(raw)}`, () => {
      expect(parseModuleSettings(raw, report)).toEqual(DEFAULT_MODULE_SETTINGS);
      expect(report).not.toHaveBeenCalled();
    });
  }

  it('leaves an optional field out of the defaults', () => {
    expect(DEFAULT_MODULE_SETTINGS.kpi.fields).toEqual(['fcr', 'awd', 'aht']);
  });

  it('takes a title and fields, keeps their order, and leaves other modules alone', () => {
    const settings = parseModuleSettings(
      { kpi: { title: ' Today ', fields: ['calls-in-queue', 'awd'] } },
      report,
    );
    expect(settings.kpi).toEqual({
      title: 'Today',
      fields: ['calls-in-queue', 'awd'],
      labels: DEFAULT_MODULE_SETTINGS.kpi.labels,
    });
    expect(settings.sla).toEqual(DEFAULT_MODULE_SETTINGS.sla);
    expect(report).not.toHaveBeenCalled();
  });

  it('leaves out an unknown field and says so, and shows no field twice', () => {
    const fields = ['awd', 'awdd', 'awd'];
    expect(parseModuleSettings({ kpi: { fields } }, report).kpi.fields).toEqual(['awd']);
    expect(report.calls.first().args[0]).toContain('"awdd"');
  });

  for (const fields of [[], 'awd', ['nope'], null, 5]) {
    it(`uses the default fields for ${JSON.stringify(fields)}`, () => {
      expect(parseModuleSettings({ kpi: { fields } }, report)).toEqual(DEFAULT_MODULE_SETTINGS);
      expect(report).toHaveBeenCalledTimes(1);
    });
  }

  for (const raw of [{ kpi: { title: 5 } }, { kpi: { title: ' ' } }, { kpi: null }, null, []]) {
    it(`uses the defaults and says so for ${JSON.stringify(raw)}`, () => {
      expect(parseModuleSettings(raw, report)).toEqual(DEFAULT_MODULE_SETTINGS);
      expect(report).toHaveBeenCalledTimes(1);
    });
  }

  it('takes other names for fields, and keeps the usual name of the rest', () => {
    const { kpi } = parseModuleSettings({ kpi: { labels: { aht: ' Speed ' } } }, report);
    expect(kpi.labels).toEqual({ ...DEFAULT_MODULE_SETTINGS.kpi.labels, aht: 'Speed' });
    expect(report).not.toHaveBeenCalled();
  });

  it('uses the usual name for one that is no text, and says so', () => {
    const labels = { aht: 5, awd: ' ', ahtt: 'Speed' };
    expect(parseModuleSettings({ kpi: { labels } }, report)).toEqual(DEFAULT_MODULE_SETTINGS);
    expect(report).toHaveBeenCalledTimes(3);
    expect(report.calls.first().args[0]).toContain('modules.kpi.labels.ahtt is not known');
  });

  it('says so when a module or a setting is misspelled', () => {
    parseModuleSettings({ kpis: {}, constructor: {}, kpi: { feilds: ['awd'] } }, report);
    const problems = report.calls.allArgs().map(([problem]) => problem);
    expect(problems.length).toBe(3);
    expect(problems[0]).toContain('modules.kpis is not known');
    expect(problems[2]).toContain('modules.kpi.feilds is not known');
  });
});
