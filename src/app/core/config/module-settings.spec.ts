import { DEFAULT_MODULE_SETTINGS, parseModuleSettings } from './module-settings';

describe('parseModuleSettings', () => {
  let warn: jasmine.Spy;
  beforeEach(() => (warn = spyOn(console, 'warn')));

  for (const raw of [undefined, null, {}, { kpi: {} }, { kpi: null }]) {
    it(`uses the defaults, without a warning, for ${JSON.stringify(raw)}`, () => {
      expect(parseModuleSettings(raw)).toEqual(DEFAULT_MODULE_SETTINGS);
      expect(warn).not.toHaveBeenCalled();
    });
  }

  it('keeps the configured fields and their order', () => {
    const fields = ['calls-in-queue', 'awd'];
    expect(parseModuleSettings({ kpi: { fields } }).kpi.fields).toEqual(['calls-in-queue', 'awd']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('drops unknown fields, with a warning that names them, and shows no field twice', () => {
    const fields = ['awd', 'awdd', 'awd'];
    expect(parseModuleSettings({ kpi: { fields } }).kpi.fields).toEqual(['awd']);
    expect(warn.calls.first().args[0]).toContain('"awdd"');
  });

  for (const fields of [[], 'awd', ['nope'], null, 5]) {
    it(`falls back to the default fields for ${JSON.stringify(fields)}`, () => {
      expect(parseModuleSettings({ kpi: { fields } })).toEqual(DEFAULT_MODULE_SETTINGS);
      expect(warn).toHaveBeenCalledTimes(1);
    });
  }
});
