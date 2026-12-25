import { cardsOn, DEFAULT_BOARD, parseBoard } from './board';

describe('parseBoard', () => {
  let report: jasmine.Spy;
  beforeEach(() => (report = jasmine.createSpy()));

  it('uses the default board when none is configured', () => {
    expect(parseBoard(undefined, report)).toBe(DEFAULT_BOARD);
    expect(report).not.toHaveBeenCalled();
  });

  it('reads columns, and rows of one module or several', () => {
    const board = parseBoard(
      {
        columns: [{ width: 2, rows: ['queues', ['sla', 'csat']] }, { rows: ['agent-summary'] }],
      },
      report,
    );

    expect(board).toEqual({
      columns: [
        { width: 2, rows: [['queues'], ['sla', 'csat']] },
        { width: 1, rows: [['agent-summary']] },
      ],
    });
    expect(report).not.toHaveBeenCalled();
  });

  it('drops an unknown module, with a warning that names it, and keeps the rest', () => {
    const board = parseBoard(
      { columns: [{ rows: [['sla', 'slaa'], 'constructor', 7, 'kpi'] }] },
      report,
    );

    expect(board.columns).toEqual([{ width: 1, rows: [['sla'], ['kpi']] }]);
    expect(report).toHaveBeenCalledTimes(3);
    expect(report.calls.first().args[0]).toContain('"slaa"');
  });

  it('leaves no empty column behind when all its modules are unknown', () => {
    expect(
      parseBoard({ columns: [{ rows: ['nope'] }, { rows: ['sla'] }] }, report).columns.length,
    ).toBe(1);
  });

  for (const width of [0, -1, NaN, '2', null]) {
    it(`replaces a column width of ${JSON.stringify(width)} with 1`, () => {
      expect(parseBoard({ columns: [{ width, rows: ['sla'] }] }, report).columns[0].width).toBe(1);
      expect(report).toHaveBeenCalledTimes(1);
    });
  }

  for (const raw of [null, 'sla', [], {}, { columns: 'sla' }, { columns: [null, { rows: 5 }] }]) {
    it(`falls back to the default board for ${JSON.stringify(raw)}`, () => {
      expect(parseBoard(raw, report)).toBe(DEFAULT_BOARD);
      expect(report).toHaveBeenCalled();
    });
  }

  it('takes several cards of the same module, each with a name of its own', () => {
    const board = parseBoard({ columns: [{ rows: ['queues', 'queues:vip', 'queues:2'] }] }, report);
    expect(board.columns[0].rows).toEqual([['queues'], ['queues:vip'], ['queues:2']]);
    expect(report).not.toHaveBeenCalled();
  });

  it('shows a card once, and says how to have a second one', () => {
    const board = parseBoard({ columns: [{ rows: ['sla', 'kpi'] }, { rows: ['sla'] }] }, report);
    expect(board.columns).toEqual([{ width: 1, rows: [['sla'], ['kpi']] }]);
    expect(report.calls.first().args[0]).toContain('"sla" twice');
    expect(report.calls.first().args[0]).toContain('"sla:2"');
  });
});

describe('cardsOn', () => {
  it('lists the cards by column, then by row', () => {
    const board = parseBoard(
      { columns: [{ rows: [['sla', 'csat'], 'kpi'] }, { rows: ['queues'] }] },
      fail,
    );
    expect(cardsOn(board)).toEqual(['sla', 'csat', 'kpi', 'queues']);
  });
});
