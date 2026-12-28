import {
  DEFAULT_STATUS_THRESHOLDS,
  LIMIT_NAMES,
  StatusThresholds,
} from '../policies/status-thresholds.policy';
import { Board, cardsOn, DEFAULT_BOARD, parseBoard, parseColumns } from './board';
import { Brand, DEFAULT_BRAND, parseBrand } from './brand';
import {
  AllCardSettings,
  changedOnly,
  parseCardSettings,
  parseText,
  toCardSettingsFile,
} from './card-settings';
import { parseLimits } from './limits';
import { MODULE_NAMES } from './modules';
import { isObject, Report, reportUnknown, toObject } from './parsing';

/** Everything a company can change without a new build: its config.json. */
export interface AppConfig {
  title: string;
  brand: Brand;
  apiBaseUrl: string;
  pollIntervalMs: number;
  /** Whether the band at the top says what needs attention. */
  attention: boolean;
  thresholds: StatusThresholds;
  board: Board;
  modules: AllCardSettings;
}

export const DEFAULT_CONFIG: AppConfig = {
  title: 'Call Center Wallboard',
  brand: DEFAULT_BRAND,
  apiBaseUrl: '/api/v1/wallboard',
  pollIntervalMs: 3000,
  attention: true,
  thresholds: DEFAULT_STATUS_THRESHOLDS,
  board: DEFAULT_BOARD,
  modules: {},
};

// A typing mistake like 3 instead of 3000 would flood the backend with requests.
export const MIN_POLL_INTERVAL_MS = 500;
// So would a very long one: a browser counts in 32 bits, and fires a longer timer at once.
export const MAX_POLL_INTERVAL_MS = 2 ** 31 - 1;

/** Why a file can't be the settings of any board, or undefined when it can. A mistake costs
 * only the value it is in, but here nothing would be left: the default board would show up,
 * with the numbers and names of somebody else. */
export function whyUnusable(raw: unknown): string | undefined {
  if (!isObject(raw)) return 'The config file has to be an object in braces';
  const { board } = raw;
  const showsNothing = board !== undefined && parseColumns(board, () => undefined).length === 0;
  return showsNothing ? 'board has no modules to show' : undefined;
}

/** Turns the content of a config file into a complete config. Never throws. */
export function parseConfig(raw: unknown, report: Report): AppConfig {
  const file = toObject(raw, 'The config file', report);
  reportUnknown(file, Object.keys(DEFAULT_CONFIG), '', report);

  const limits = parseLimits(
    file['thresholds'],
    'thresholds',
    LIMIT_NAMES,
    DEFAULT_STATUS_THRESHOLDS,
    report,
  );
  const thresholds = { ...DEFAULT_STATUS_THRESHOLDS, ...limits };
  return {
    title: parseText(file['title'], DEFAULT_CONFIG.title, 'title', report),
    brand: parseBrand(file['brand'], report),
    apiBaseUrl: parseText(file['apiBaseUrl'], DEFAULT_CONFIG.apiBaseUrl, 'apiBaseUrl', report),
    pollIntervalMs: parsePollInterval(file['pollIntervalMs'], report),
    attention: parseSwitch(file['attention'], DEFAULT_CONFIG.attention, 'attention', report),
    thresholds,
    board: parseBoard(file['board'], report),
    modules: parseCardSettings(file['modules'], thresholds, report),
  };
}

// The opposite of parseConfig(). Leaves out what is as usual, so a company's file shows
// what is special about that company.
export function toConfigFile(config: AppConfig): object {
  return {
    title: config.title,
    brand: changedOnly(config.brand, DEFAULT_BRAND),
    apiBaseUrl: config.apiBaseUrl,
    pollIntervalMs: config.pollIntervalMs,
    attention: config.attention === DEFAULT_CONFIG.attention ? undefined : config.attention,
    thresholds: changedOnly(config.thresholds, DEFAULT_STATUS_THRESHOLDS),
    board: {
      columns: config.board.columns
        .filter((column) => column.rows.length > 0)
        .map(({ width, rows }) => ({
          width,
          rows: rows.map((row) => (row.length === 1 ? row[0] : row)),
        })),
    },
    modules: toCardSettingsFile(withoutForgotten(config)),
  };
}

// An extra card that is no longer on the board can't come back, so its settings go too.
function withoutForgotten({ board, modules }: AppConfig): AllCardSettings {
  const kept: readonly string[] = [...MODULE_NAMES, ...cardsOn(board)];
  return Object.fromEntries(Object.entries(modules).filter(([card]) => kept.includes(card)));
}

function parseSwitch(raw: unknown, fallback: boolean, path: string, report: Report): boolean {
  if (typeof raw === 'boolean') return raw;
  if (raw !== undefined) report(`${path} has to be true or false, so ${fallback} is used`);
  return fallback;
}

function parsePollInterval(raw: unknown, report: Report): number {
  const min = MIN_POLL_INTERVAL_MS;
  const max = MAX_POLL_INTERVAL_MS;
  if (Number.isInteger(raw) && (raw as number) >= min && (raw as number) <= max) {
    return raw as number;
  }
  if (raw !== undefined) {
    report(
      `pollIntervalMs has to be a whole number from ${min} to ${max}, ` +
        `so ${DEFAULT_CONFIG.pollIntervalMs} is used`,
    );
  }
  return DEFAULT_CONFIG.pollIntervalMs;
}
