import dotone from '../../../../companies/dotone/config.json';
import { DEFAULT_BOARD, parseBoard, resourcesOn } from './board';
import { parseModuleSettings } from './module-settings';

describe('parseBoard', () => {
  let warn: jasmine.Spy;
  beforeEach(() => (warn = spyOn(console, 'warn')));

  it('uses the default board when none is configured', () => {
    expect(parseBoard(undefined)).toBe(DEFAULT_BOARD);
    expect(warn).not.toHaveBeenCalled();
  });

  it('reads columns, and rows of one module or several', () => {
    const board = parseBoard({
      columns: [{ width: 2, rows: ['queues', ['sla', 'csat']] }, { rows: ['agent-summary'] }],
    });

    expect(board).toEqual({
      columns: [
        { width: 2, rows: [['queues'], ['sla', 'csat']] },
        { width: 1, rows: [['agent-summary']] },
      ],
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('drops an unknown module, with a warning that names it, and keeps the rest', () => {
    const board = parseBoard({ columns: [{ rows: [['sla', 'slaa'], 'constructor', 7, 'kpi'] }] });

    expect(board.columns).toEqual([{ width: 1, rows: [['sla'], ['kpi']] }]);
    expect(warn).toHaveBeenCalledTimes(3);
    expect(warn.calls.first().args[0]).toContain('"slaa"');
  });

  it('leaves no empty column behind when all its modules are unknown', () => {
    expect(parseBoard({ columns: [{ rows: ['nope'] }, { rows: ['sla'] }] }).columns.length).toBe(1);
  });

  for (const width of [0, -1, NaN, '2', null]) {
    it(`replaces a column width of ${JSON.stringify(width)} with 1`, () => {
      expect(parseBoard({ columns: [{ width, rows: ['sla'] }] }).columns[0].width).toBe(1);
      expect(warn).toHaveBeenCalledTimes(1);
    });
  }

  for (const raw of [null, 'sla', [], {}, { columns: 'sla' }, { columns: [null, { rows: 5 }] }]) {
    it(`falls back to the default board for ${JSON.stringify(raw)}`, () => {
      expect(parseBoard(raw)).toBe(DEFAULT_BOARD);
      expect(warn).toHaveBeenCalled();
    });
  }

  // The same board is written in both places; this is what keeps them the same.
  it('reads the board in the shipped config.json as the default board', async () => {
    const config = await (await fetch('/assets/config.json')).json();
    expect(config.board).toBeDefined();
    expect(parseBoard(config.board)).toEqual(DEFAULT_BOARD);
    expect(warn).not.toHaveBeenCalled();
  });
});

// One line per file in companies/.
for (const [company, config] of Object.entries({ dotone })) {
  it(`reads the settings of ${company} without a warning`, () => {
    const warn = spyOn(console, 'warn');
    expect(parseBoard(config.board)).not.toBe(DEFAULT_BOARD);
    parseModuleSettings(config.modules);
    expect(warn).not.toHaveBeenCalled();
  });
}

describe('resourcesOn', () => {
  it('lists the data of every module on the board, once', () => {
    const board = parseBoard({ columns: [{ rows: [['sla', 'csat'], 'kpi'] }] });
    expect([...resourcesOn(board)]).toEqual(['serviceMetrics', 'callSummary']);
  });
});
