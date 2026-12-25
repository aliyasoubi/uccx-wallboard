import { isCardName, isMetric, MODULE_NAMES, moduleInfo } from './modules';

describe('isCardName', () => {
  it('knows every module, and more cards of the same one', () => {
    for (const name of MODULE_NAMES) expect(isCardName(name)).withContext(name).toBeTrue();
    for (const name of ['queues:vip', 'kpi:2', 'sla:night-shift_1']) {
      expect(isCardName(name)).withContext(name).toBeTrue();
    }
  });

  for (const name of [
    'slaa',
    'constructor',
    ':vip',
    'queues:',
    'queues:a:b',
    'queues:a b',
    7,
    null,
  ]) {
    it(`refuses ${JSON.stringify(name)}`, () => expect(isCardName(name)).toBeFalse());
  }
});

// What the types can't say about the table.
describe('MODULES', () => {
  for (const name of MODULE_NAMES) {
    const { fields, optional = [], look, gauge, uses = [] } = moduleInfo(name);

    it(`has a complete description of ${name}`, () => {
      expect(optional.every((field) => field in fields)).toBeTrue();
      // Without data it would never be requested, and never be stale.
      const metrics = Object.values(fields).filter(isMetric);
      expect(uses.length > 0 || metrics.every((metric) => metric.uses)).toBeTrue();
      expect(look === 'gauge').toBe(gauge !== undefined);
      if (look === 'gauge') expect(Object.keys(fields).length).toBe(1);
    });
  }
});
