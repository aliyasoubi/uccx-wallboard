import { ResourceKey } from '../data-access/resources';
import { MODULE_NAMES, ModuleName, moduleInfo } from './modules';
import { Report, toList, toObject } from './parsing';

export interface BoardColumn {
  /** Relative to the other columns: 2 is twice as wide as 1. */
  width: number;
  /** Top to bottom. The modules in one row sit side by side. */
  rows: ModuleName[][];
}

export interface Board {
  columns: BoardColumn[];
}

export const DEFAULT_BOARD: Board = {
  columns: [
    { width: 1, rows: [['calls-summary'], ['top-agents'], ['sla', 'csat'], ['kpi']] },
    { width: 1.05, rows: [['queues'], ['agent-state', 'agent-of-month']] },
    { width: 0.9, rows: [['agent-summary']] },
  ],
};

export function modulesOn(board: Board): ModuleName[] {
  return board.columns.flatMap((column) => column.rows.flat());
}

/** The data that the modules on the board show. */
export function resourcesOn(board: Board): Set<ResourceKey> {
  return new Set(modulesOn(board).flatMap((name) => moduleInfo(name).uses));
}

/** The "board" block of a config file. */
export function parseBoard(raw: unknown, report: Report): Board {
  if (raw === undefined) return DEFAULT_BOARD;

  const placed = new Set<unknown>();
  const place = (name: unknown): name is ModuleName => {
    if (!MODULE_NAMES.includes(name as ModuleName)) {
      report(
        `board has an unknown module ${JSON.stringify(name)}, which is left out. ` +
          `Known: ${MODULE_NAMES.join(', ')}`,
      );
      return false;
    }
    if (placed.has(name)) {
      report(`board has ${JSON.stringify(name)} twice, so only the first one shows`);
      return false;
    }
    placed.add(name);
    return true;
  };

  const columns = toList(toObject(raw, 'board', report)['columns'])
    .map((value): BoardColumn => {
      const column = toObject(value, 'A column of the board', report);
      return {
        width: parseWidth(column['width'], report),
        // A row is a list of modules, or just the name when it holds only one.
        rows: toList(column['rows'])
          .map((row) => [row].flat().filter(place))
          .filter((row) => row.length > 0),
      };
    })
    .filter((column) => column.rows.length > 0);
  if (columns.length > 0) return { columns };

  report('board has no modules to show, so the default board is used');
  return DEFAULT_BOARD;
}

function parseWidth(raw: unknown, report: Report): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
  if (raw !== undefined)
    report(`A column width of ${JSON.stringify(raw)} is not possible, so it is 1`);
  return 1;
}
