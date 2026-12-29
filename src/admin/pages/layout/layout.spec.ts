import { Board } from '../../../app/core/config/board';
import { CardName } from '../../../app/core/config/modules';
import {
  addColumn,
  Direction,
  moveToNewRow,
  moveToRow,
  nameForAnother,
  placeOf,
  removeColumn,
  removeCard,
  setColumnWidth,
  step,
} from './layout';

type Rows = CardName[][];

describe('layout', () => {
  const board = (...columns: Rows[]): Board => ({
    columns: columns.map((rows) => ({ width: 1, rows })),
  });
  const rowsOf = ({ columns }: Board) => columns.map(({ rows }) => rows);

  const start = board([['sla', 'csat'], ['kpi']], [['queues']]);

  it('finds a module', () => {
    expect(placeOf(start, 'csat')).toEqual({ column: 0, row: 0, index: 1 });
    expect(placeOf(start, 'call-totals')).toBeUndefined();
  });

  it('puts a module into a row, from another row, the same row or from off the board', () => {
    const to = { column: 0, row: 0, index: 0 };
    expect(rowsOf(moveToRow(start, 'queues', to))).toEqual([
      [['queues', 'sla', 'csat'], ['kpi']],
      [],
    ]);
    expect(rowsOf(moveToRow(start, 'csat', to))).toEqual([
      [['csat', 'sla'], ['kpi']],
      [['queues']],
    ]);
    expect(rowsOf(moveToRow(start, 'agent-state', to))[0][0]).toEqual([
      'agent-state',
      'sla',
      'csat',
    ]);
  });

  it('gives a module a row of its own', () => {
    const moved = moveToNewRow(start, 'csat', { column: 1, row: 1 });
    expect(rowsOf(moved)).toEqual([
      [['sla'], ['kpi']],
      [['queues'], ['csat']],
    ]);
  });

  // Its old row disappears, which moves up every row below that one.
  it('counts the rows as they are on the screen when a row disappears', () => {
    const three = board([['sla'], ['kpi'], ['queues']]);
    const moved = moveToNewRow(three, 'sla', { column: 0, row: 2 });
    expect(rowsOf(moved)).toEqual([[['kpi'], ['sla'], ['queues']]]);
    const shared = moveToRow(three, 'sla', { column: 0, row: 2, index: 1 });
    expect(rowsOf(shared)).toEqual([[['kpi'], ['queues', 'sla']]]);
  });

  it('leaves the board it was given alone', () => {
    const before = JSON.stringify(start);
    moveToRow(start, 'queues', { column: 0, row: 0, index: 0 });
    removeCard(start, 'sla');
    expect(JSON.stringify(start)).toBe(before);
  });

  it('takes a module off the board', () => {
    expect(rowsOf(removeCard(start, 'kpi'))).toEqual([[['sla', 'csat']], [['queues']]]);
  });

  it('adds, resizes and removes columns', () => {
    const wider = setColumnWidth(addColumn(start), 2, 1.5);
    expect(wider.columns[2]).toEqual({ width: 1.5, rows: [] });
    expect(rowsOf(removeColumn(wider, 0))).toEqual([[['queues']], []]);
  });

  it('finds a name for another card like one that is there', () => {
    expect(nameForAnother('queues', ['queues'])).toBe('queues:2');
    expect(nameForAnother('queues:2', ['queues', 'queues:2', 'queues:3'])).toBe('queues:4');
    expect(nameForAnother('sla:vip', ['sla:vip'])).toBe('sla:2');
  });

  describe('step', () => {
    const steps = (from: Board, name: CardName, ...directions: Direction[]) =>
      directions.map((direction) => rowsOf((from = step(from, name, direction))));

    it('goes up through every place in a column', () => {
      expect(steps(board([['sla'], ['kpi'], ['csat']]), 'csat', 'up', 'up', 'up', 'up')).toEqual([
        [[['sla'], ['kpi', 'csat']]],
        [[['sla'], ['csat'], ['kpi']]],
        [[['sla', 'csat'], ['kpi']]],
        [[['csat'], ['sla'], ['kpi']]],
      ]);
    });

    it('goes down through every place in a column', () => {
      expect(steps(board([['sla'], ['kpi']]), 'sla', 'down', 'down')).toEqual([
        [[['kpi', 'sla']]],
        [[['kpi'], ['sla']]],
      ]);
    });

    it('goes right through the row and then to the next column', () => {
      expect(steps(start, 'sla', 'right', 'right')).toEqual([
        [[['csat', 'sla'], ['kpi']], [['queues']]],
        [
          [['csat'], ['kpi']],
          [['sla'], ['queues']],
        ],
      ]);
    });

    it('goes to the end of a shorter column', () => {
      expect(steps(start, 'kpi', 'right')[0]).toEqual([[['sla', 'csat']], [['queues'], ['kpi']]]);
    });

    it('stays where it is at the edge of the board', () => {
      const alone = board([['sla']]);
      for (const direction of ['up', 'down', 'left', 'right'] as const) {
        expect(step(alone, 'sla', direction)).toBe(alone);
      }
      expect(step(alone, 'kpi', 'up')).toBe(alone);
    });
  });
});
