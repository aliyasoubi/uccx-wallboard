import {
  DEFAULT_STATUS_THRESHOLDS,
  LIMIT_NAMES,
  StatusThresholds,
} from '../policies/status-thresholds.policy';
import { ResourceKey, RESOURCES } from '../resources/resources';
import { parseApiAddress, parsePath } from './address';
import { Board, cardsOn, DEFAULT_BOARD, parseBoard, parseColumns } from './board';
import { Brand, DEFAULT_BRAND, parseBrand } from './brand';
import { AllCardSettings, parseCardSettings, toCardSettingsFile } from './card-settings';
import { parseLimits } from './limits';
import { MODULE_NAMES } from './modules';
import { changedOnly, isObject, parseText, Report, reportUnknown, toObject } from './parsing';

export type Paths = Readonly<Record<ResourceKey, string>>;

const RESOURCE_KEYS = Object.keys(RESOURCES) as ResourceKey[];
export const DEFAULT_PATHS = Object.fromEntries(
  RESOURCE_KEYS.map((key) => [key, RESOURCES[key].path]),
) as Paths;

/** Everything a company can change without a new build: its config.json. */
export interface AppConfig {
  title: string;
  brand: Brand;
  apiBaseUrl: string;
  /** What comes after it for each kind of data, for a backend that calls it something else. */
  paths: Paths;
  pollIntervalMs: number;
  /** How long to wait for an answer. */
  requestTimeoutMs: number;
  /** How many polls in a row have to fail before old numbers stop passing for current ones.
   * The same for one failing request and for a lost connection. */
  missedPollsBeforeStale: number;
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
  paths: DEFAULT_PATHS,
  pollIntervalMs: 3000,
  // Long enough for one slow response, short enough that a request that hangs shows up on
  // the board within a few polls.
  requestTimeoutMs: 8000,
  missedPollsBeforeStale: 3,
  attention: true,
  thresholds: DEFAULT_STATUS_THRESHOLDS,
  board: DEFAULT_BOARD,
  modules: {},
};

/** From the least to the most that each number can be. */
export const RANGES = {
  // A typing mistake like 3 instead of 3000 would flood the backend with requests. So would a
  // very long one: a browser counts in 32 bits, and fires a longer timer at once.
  pollIntervalMs: { min: 500, max: 2 ** 31 - 1 },
  // With less, a backend that is only slow would never get through.
  requestTimeoutMs: { min: 1000, max: 120_000 },
  // With many more, old numbers would pass for current ones for hours.
  missedPollsBeforeStale: { min: 1, max: 100 },
};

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
    apiBaseUrl: parseApiAddress(file['apiBaseUrl'], DEFAULT_CONFIG.apiBaseUrl, report),
    paths: parsePaths(file['paths'], report),
    pollIntervalMs: parseNumber(file, 'pollIntervalMs', report),
    requestTimeoutMs: parseNumber(file, 'requestTimeoutMs', report),
    missedPollsBeforeStale: parseNumber(file, 'missedPollsBeforeStale', report),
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
    paths: changedOnly(config.paths, DEFAULT_PATHS),
    pollIntervalMs: config.pollIntervalMs,
    requestTimeoutMs: unlessUsual(config, 'requestTimeoutMs'),
    missedPollsBeforeStale: unlessUsual(config, 'missedPollsBeforeStale'),
    attention: unlessUsual(config, 'attention'),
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

function unlessUsual<K extends keyof AppConfig>(config: AppConfig, key: K) {
  return config[key] === DEFAULT_CONFIG[key] ? undefined : config[key];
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

function parsePaths(raw: unknown, report: Report): Paths {
  const paths = toObject(raw, 'paths', report);
  reportUnknown(paths, RESOURCE_KEYS, 'paths.', report);
  return Object.fromEntries(
    RESOURCE_KEYS.map((key) => [
      key,
      parsePath(paths[key], DEFAULT_PATHS[key], `paths.${key}`, report),
    ]),
  ) as Paths;
}

function parseNumber(
  file: Record<string, unknown>,
  key: keyof typeof RANGES,
  report: Report,
): number {
  const raw = file[key];
  const { min, max } = RANGES[key];
  if (Number.isInteger(raw) && (raw as number) >= min && (raw as number) <= max) {
    return raw as number;
  }
  const usual = DEFAULT_CONFIG[key];
  if (raw !== undefined) {
    report(`${key} has to be a whole number from ${min} to ${max}, so ${usual} is used`);
  }
  return usual;
}
