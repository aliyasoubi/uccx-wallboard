import { Board } from '../../core/config/board';
import { ModuleName } from '../../core/config/modules';

// Every way to change the layout of a board. Each function returns a new board and
// leaves the old one alone.

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Place {
  column: number;
  row: number;
  /** Position in the row, from the left. */
  index: number;
}

export function placeOf(board: Board, name: ModuleName): Place | undefined {
  for (const [column, { rows }] of board.columns.entries()) {
    const row = rows.findIndex((modules) => modules.includes(name));
    if (row >= 0) return { column, row, index: rows[row].indexOf(name) };
  }
  return undefined;
}

/** Puts a module next to the ones in a row. */
export function moveToRow(board: Board, name: ModuleName, { column, row, index }: Place): Board {
  return change(board, name, (columns) => columns[column].rows[row].splice(index, 0, name));
}

/** Gives a module a row of its own, above the row that is there now. */
export function moveToNewRow(
  board: Board,
  name: ModuleName,
  { column, row }: Omit<Place, 'index'>,
): Board {
  return change(board, name, (columns) => columns[column].rows.splice(row, 0, [name]));
}

export function removeModule(board: Board, name: ModuleName): Board {
  return change(board, name, () => undefined);
}

// One step for the arrow buttons. Up and down go through every place there is: next
// to the modules of the row above, then a row of its own above that one, and so on.
// Left and right change places within the row, then go to the next column.
export function step(board: Board, name: ModuleName, direction: Direction): Board {
  const place = placeOf(board, name);
  if (!place) return board;
  const { column, row, index } = place;
  const { rows } = board.columns[column];
  const alone = rows[row].length === 1;
  const forward = direction === 'down' || direction === 'right';

  if (direction === 'up' || direction === 'down') {
    if (!alone) return moveToNewRow(board, name, { column, row: forward ? row + 1 : row });
    const next = forward ? row + 1 : row - 1;
    if (!rows[next]) return board;
    return moveToRow(board, name, { column, row: next, index: rows[next].length });
  }

  const nextIndex = forward ? index + 1 : index - 1;
  if (rows[row][nextIndex]) return moveToRow(board, name, { column, row, index: nextIndex });
  const nextColumn = forward ? column + 1 : column - 1;
  if (!board.columns[nextColumn]) return board;
  const lastRow = board.columns[nextColumn].rows.length;
  return moveToNewRow(board, name, { column: nextColumn, row: Math.min(row, lastRow) });
}

export function addColumn(board: Board): Board {
  return { columns: [...board.columns, { width: 1, rows: [] }] };
}

/** Its modules leave the board with it. */
export function removeColumn(board: Board, column: number): Board {
  return { columns: board.columns.filter((_, index) => index !== column) };
}

export function setColumnWidth(board: Board, column: number, width: number): Board {
  return {
    columns: board.columns.map((current, index) =>
      index === column ? { ...current, width } : current,
    ),
  };
}

// Takes the module off the board, lets `edit` put it back, and only then removes
// empty rows. Any earlier, the row numbers that `edit` uses would be off by one.
function change(
  board: Board,
  name: ModuleName,
  edit: (columns: Board['columns']) => unknown,
): Board {
  const columns = board.columns.map(({ width, rows }) => ({
    width,
    rows: rows.map((row) => row.filter((module) => module !== name)),
  }));
  edit(columns);
  return {
    columns: columns.map(({ width, rows }) => ({
      width,
      rows: rows.filter((row) => row.length > 0),
    })),
  };
}
