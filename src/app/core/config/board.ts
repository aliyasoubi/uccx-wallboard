import { ResourceKey } from '../models/domain';

interface BoardModule {
  /** The data it shows. Decides what is requested, and when its card is stale. */
  uses: ResourceKey[];
  /** True to share the column's spare height, false to be as tall as its content. */
  fill: boolean;
}

// Every module a board can show, by the name used in assets/config.json. To add
// one: list it here, then give it a @case in dashboard.component.html. The build
// fails until both are done.
export const BOARD_MODULES = {
  'calls-summary': { uses: ['callSummary', 'outboundStats'], fill: false },
  'top-agents': { uses: ['agents'], fill: false },
  sla: { uses: ['serviceMetrics'], fill: true },
  csat: { uses: ['serviceMetrics'], fill: true },
  kpi: { uses: ['callSummary', 'serviceMetrics'], fill: false },
  queues: { uses: ['queues'], fill: true },
  'agent-state': { uses: ['agentStateSummary'], fill: false },
  'agent-of-month': { uses: ['agentsOfMonth'], fill: false },
  'call-totals': { uses: ['totalCallSummary'], fill: false },
  'agent-summary': { uses: ['agents'], fill: true },
} satisfies Record<string, BoardModule>;

export type ModuleName = keyof typeof BOARD_MODULES;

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

export function resourcesOn(board: Board): Set<ResourceKey> {
  const modules = board.columns.flatMap((column) => column.rows.flat());
  return new Set(modules.flatMap((name): ResourceKey[] => BOARD_MODULES[name].uses));
}

// config.json is edited by hand, so nothing in it is trusted: a mistake costs
// the one module or width it is in, and the rest of the board still shows.
export function parseBoard(raw: unknown): Board {
  if (raw === undefined) return DEFAULT_BOARD;

  const columns = toArray((raw as { columns?: unknown } | null)?.columns)
    .map(parseColumn)
    .filter((column) => column.rows.length > 0);
  if (columns.length > 0) return { columns };

  console.warn('[AppConfigService] Ignoring board, it has no modules to show. Using the default');
  return DEFAULT_BOARD;
}

function parseColumn(raw: unknown): BoardColumn {
  const column = raw as { width?: unknown; rows?: unknown } | null;
  return {
    width: validWidth(column?.width),
    // A row is a list of modules, or just the name when it holds only one.
    rows: toArray(column?.rows)
      .map((row) => [row].flat().filter(isModuleName))
      .filter((row) => row.length > 0),
  };
}

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function validWidth(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  if (value !== undefined) {
    console.warn(
      `[AppConfigService] Ignoring invalid board column width (${JSON.stringify(value)}), using 1`,
    );
  }
  return 1;
}

function isModuleName(value: unknown): value is ModuleName {
  if (typeof value === 'string' && Object.hasOwn(BOARD_MODULES, value)) return true;
  console.warn(
    `[AppConfigService] Ignoring unknown board module ${JSON.stringify(value)}. ` +
      `Available: ${Object.keys(BOARD_MODULES).join(', ')}`,
  );
  return false;
}
