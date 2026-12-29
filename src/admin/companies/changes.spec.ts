import { DEFAULT_CONFIG } from '../../app/core/config/app-config';
import { DEFAULT_BOARD } from '../../app/core/config/board';
import { defaultSettings } from '../../app/core/config/card-settings';
import { changesBetween } from './changes';
import { NO_SERVER } from './server-settings';
import { CompanySettings, toFiles } from './settings';

describe('changesBetween', () => {
  const usual: CompanySettings = { config: DEFAULT_CONFIG, server: NO_SERVER };
  const since = (after: Partial<CompanySettings['config']>, server = NO_SERVER) =>
    changesBetween(
      toFiles(usual),
      toFiles({ config: { ...DEFAULT_CONFIG, ...after }, server }),
      after.modules ?? {},
    );

  it('finds none in the same settings', () => {
    expect(since({})).toEqual([]);
  });

  it('says what something was and is, where that is short', () => {
    const [title] = since({ title: 'Acme' });
    expect(title).toEqual(
      jasmine.objectContaining({ page: 'general', label: 'Title', after: 'Acme' }),
    );
    const [domain] = since({}, { ...NO_SERVER, domain: 'a.example' });
    expect([domain.page, domain.before, domain.after]).toEqual(['release', 'usual', 'a.example']);
    const [logo] = since({ brand: { ...DEFAULT_CONFIG.brand, logo: `data:${'x'.repeat(99)}` } });
    expect(logo.after).toBe('');
    expect(since({ pollIntervalMs: 5000 })[0].after).toBe('5');
  });

  it('counts the plan as one, whatever was moved in it', () => {
    const board = { columns: DEFAULT_BOARD.columns.slice(1) };
    expect(since({ board }).map(({ label }) => label)).toEqual(['Layout']);
  });

  it('counts both sides of a limit as one, and all new names on a card', () => {
    const kpi = {
      ...defaultSettings('kpi'),
      labels: { ...defaultSettings('kpi').labels, awd: 'Wait', aht: 'Talk' },
      limits: { avgWaitSeconds: { warning: 1, critical: 2 } },
    };
    const thresholds = { ...DEFAULT_CONFIG.thresholds, slaPercent: { warning: 9, critical: 8 } };
    const labels = since({ modules: { kpi }, thresholds }).map(({ label }) => label);
    expect(labels.sort()).toEqual(['KPI Metrics: Average wait', 'KPI Metrics: names', 'SLA']);
  });
});
