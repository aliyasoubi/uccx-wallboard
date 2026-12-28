import { CardName, isCardName, MODULE_NAMES, moduleInfo } from './modules';
import { Report, toList, toObject } from './parsing';

export interface BoardColumn {
  /** Relative to the other columns: 2 is twice as wide as 1. */
  width: number;
  /** Top to bottom. The cards in one row sit side by side. */
  rows: CardName[][];
}

export interface Board {
  columns: BoardColumn[];
}

export const DEFAULT_BOARD: Board = {
  columns: [
    { width: 1, rows: [['calls-summary'], ['top-agents'], ['sla', 'csat'], ['kpi']] },
    { width: 1.15, rows: [['queues'], ['agent-state', 'agent-of-month']] },
    { width: 0.9, rows: [['agent-summary']] },
  ],
};

export function cardsOn(board: Board): CardName[] {
  return board.columns.flatMap((column) => column.rows.flat());
}

/** For CSS: "1fr 1.15fr 0.9fr". */
export function columnWidths({ columns }: Board): string {
  return columns.map(({ width }) => `${width}fr`).join(' ');
}

/** Whether a row shares the spare height of its column. The others are as tall as their
 * content. */
export function fills(row: readonly CardName[]): boolean {
  return row.some((name) => moduleInfo(name).fill);
}

/** The "board" block of a config file. */
export function parseBoard(raw: unknown, report: Report): Board {
  if (raw === undefined) return DEFAULT_BOARD;
  const columns = parseColumns(raw, report);
  if (columns.length > 0) return { columns };

  // A wall never gets here, see whyUnusable() in app-config.ts.
  report('board has no modules to show, so no screen would use this file');
  return DEFAULT_BOARD;
}

/** Only the columns with something to show. */
export function parseColumns(raw: unknown, report: Report): BoardColumn[] {
  const placed = new Set<unknown>();
  const place = (name: unknown): name is CardName => {
    if (!isCardName(name)) {
      report(
        `board has an unknown module ${JSON.stringify(name)}, which is left out. ` +
          `Known: ${MODULE_NAMES.join(', ')}`,
      );
      return false;
    }
    if (placed.has(name)) {
      report(
        `board has ${JSON.stringify(name)} twice, so only the first one shows. ` +
          `Give the second one a name of its own, such as "${name}:2"`,
      );
      return false;
    }
    placed.add(name);
    return true;
  };

  return toList(toObject(raw, 'board', report)['columns'])
    .map((value): BoardColumn => {
      const column = toObject(value, 'A column of the board', report);
      return {
        width: parseWidth(column['width'], report),
        // A row is a list of cards, or just the name when it holds only one.
        rows: toList(column['rows'])
          .map((row) => [row].flat().filter(place))
          .filter((row) => row.length > 0),
      };
    })
    .filter((column) => column.rows.length > 0);
}

function parseWidth(raw: unknown, report: Report): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
  if (raw !== undefined)
    report(`A column width of ${JSON.stringify(raw)} is not possible, so it is 1`);
  return 1;
}
