import { parseConfig } from '../../app/core/config/app-config';
import { defaultSettings } from '../../app/core/config/card-settings';
import { mistakeAt, mistakeFrom } from './mistakes';
import { parseServer } from './server-settings';

describe('the mistakes in the settings', () => {
  const modules = { kpi: { ...defaultSettings('kpi'), title: 'Speed' } };
  const mistakesIn = (config: object, server: object = {}) => {
    const problems: string[] = [];
    parseConfig(config, (problem) => problems.push(problem));
    parseServer(server, (problem) => problems.push(problem));
    return problems.map((problem) => mistakeFrom(problem, modules));
  };

  // The parsers and this have to agree: a mistake on the wrong page is one that nobody finds.
  const places: [object, string, string][] = [
    [{ title: 5 }, 'general', 'Title'],
    [{ attention: 'yes' }, 'general', 'What needs attention'],
    [{ brand: { color: 'red' } }, 'appearance', 'Color'],
    [{ brand: { theme: 'nope' } }, 'appearance', 'Theme'],
    [{ apiBaseUrl: 5 }, 'data', 'Address of the API'],
    [{ pollIntervalMs: 1 }, 'data', 'Seconds between updates'],
    [{ paths: { queues: 5 } }, 'data', 'Path of Queues'],
    [{ thresholds: { slaPercent: { warning: 50, critical: 80 } } }, 'limits', 'SLA'],
    [{ board: { columns: [{ rows: ['nope'] }] } }, 'layout', 'Layout'],
    [{ modules: { kpi: { title: 5 } } }, 'cards', 'Speed: title'],
  ];
  for (const [config, page, label] of places) {
    it(`finds the place of ${JSON.stringify(config)}`, () => {
      const [mistake] = mistakesIn(config);
      expect([mistake.page, mistake.label]).toEqual([page as typeof mistake.page, label]);
    });
  }

  it('finds the place of what is wrong with the server', () => {
    const mistakes = mistakesIn({}, { backend: 'nope', domain: 'a b' });
    expect(mistakes.map(({ page }) => page)).toEqual(['data', 'release']);
  });

  it('opens the card that has the mistake', () => {
    const limits = { avgWaitSeconds: { warning: 60, critical: 30 } };
    const [mistake] = mistakesIn({ modules: { kpi: { limits } } });
    expect([mistake.card, mistake.label]).toEqual(['kpi', 'Speed: Average wait']);
  });

  it('says it in words for beside a field, without its path or what a board would do', () => {
    const [order] = mistakesIn({ thresholds: { slaPercent: { warning: 50, critical: 80 } } });
    expect(order.text).toBe('Has amber and red the wrong way round');
    const [range, logo, color] = [
      ...mistakesIn({ pollIntervalMs: 1 }),
      ...mistakesIn({ brand: { logo: 5 } }),
      ...mistakesIn({ brand: { color: '#d22630' } }),
    ].map(({ text }) => text);
    expect(range).toMatch(/^Has to be from [\d.]+ to \d+$/);
    expect(logo).toBe('Has to be the address of a picture');
    expect(color).toContain('mean something on the board. Blue, purple and pink are free');
  });

  it('finds the mistake of a field, also when it is deeper in the file', () => {
    const mistakes = mistakesIn({ modules: { kpi: { title: 5 } } });
    expect(mistakeAt(mistakes, 'modules.kpi')).not.toBe('');
    expect(mistakeAt(mistakes, 'modules.kp')).toBe('');
    expect(mistakeAt(mistakes, 'title')).toBe('');
  });
});
