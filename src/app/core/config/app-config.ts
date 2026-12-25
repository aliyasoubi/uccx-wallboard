import {
  DEFAULT_STATUS_THRESHOLDS,
  inOrder,
  LIMIT_NAMES,
  LimitName,
  StatusThresholds,
} from '../policies/status-thresholds.policy';
import { Board, DEFAULT_BOARD, parseBoard } from './board';
import { Brand, DEFAULT_BRAND, parseBrand } from './brand';
import {
  AllModuleSettings,
  DEFAULT_MODULE_SETTINGS,
  MODULE_NAMES,
  ModuleSettings,
  parseModuleSettings,
  parseTitle,
} from './modules';
import { Report, reportUnknown, toObject } from './parsing';

/** Everything a company can change without a new build: its config.json. */
export interface AppConfig {
  title: string;
  brand: Brand;
  apiBaseUrl: string;
  pollIntervalMs: number;
  thresholds: StatusThresholds;
  board: Board;
  modules: AllModuleSettings;
}

export const DEFAULT_CONFIG: AppConfig = {
  title: 'Call Center Wallboard',
  brand: DEFAULT_BRAND,
  apiBaseUrl: '/api/v1/wallboard',
  pollIntervalMs: 3000,
  thresholds: DEFAULT_STATUS_THRESHOLDS,
  board: DEFAULT_BOARD,
  modules: DEFAULT_MODULE_SETTINGS,
};

// A typing mistake like 3 instead of 3000 would flood the backend with requests.
export const MIN_POLL_INTERVAL_MS = 500;

/** Turns the content of a config file into a complete config. Never throws. */
export function parseConfig(raw: unknown, report: Report): AppConfig {
  const file = toObject(raw, 'The config file', report);
  reportUnknown(file, Object.keys(DEFAULT_CONFIG), '', report);
  return {
    title: parseTitle(file['title'], DEFAULT_CONFIG.title, 'The board', report),
    brand: parseBrand(file['brand'], report),
    apiBaseUrl: parseApiBaseUrl(file['apiBaseUrl'], report),
    pollIntervalMs: parsePollInterval(file['pollIntervalMs'], report),
    thresholds: parseThresholds(file['thresholds'], report),
    board: parseBoard(file['board'], report),
    modules: parseModuleSettings(file['modules'], report),
  };
}

// The opposite of parseConfig(). Leaves out every limit and module that is as
// usual, so a company's file shows what is special about that company.
export function toConfigFile(config: AppConfig): object {
  const changedOnly = <T extends object>(values: T, defaults: T): Partial<T> | undefined => {
    const changed = (Object.keys(values) as (keyof T)[]).filter(
      (key) => !same(values[key], defaults[key]),
    );
    if (changed.length === 0) return undefined;
    return Object.fromEntries(changed.map((key) => [key, values[key]])) as Partial<T>;
  };
  const modules = MODULE_NAMES.flatMap((name) => {
    const { labels, ...settings } = config.modules[name];
    const usual: ModuleSettings = DEFAULT_MODULE_SETTINGS[name];
    // A label that was cleared in the editor is back to the usual one.
    const named = Object.fromEntries(Object.entries(labels).filter(([, label]) => label.trim()));
    const changedLabels = changedOnly(named, usual.labels);
    const changed = {
      ...changedOnly<Partial<ModuleSettings>>(settings, usual),
      ...(changedLabels && { labels: changedLabels }),
    };
    return Object.keys(changed).length > 0 ? [[name, changed]] : [];
  });

  return {
    title: config.title,
    brand: changedOnly(config.brand, DEFAULT_BRAND),
    apiBaseUrl: config.apiBaseUrl,
    pollIntervalMs: config.pollIntervalMs,
    thresholds: changedOnly(config.thresholds, DEFAULT_STATUS_THRESHOLDS),
    board: {
      columns: config.board.columns
        .filter((column) => column.rows.length > 0)
        .map(({ width, rows }) => ({
          width,
          rows: rows.map((row) => (row.length === 1 ? row[0] : row)),
        })),
    },
    modules: modules.length > 0 ? Object.fromEntries(modules) : undefined,
  };
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function parseApiBaseUrl(raw: unknown, report: Report): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (raw !== undefined) {
    report(`apiBaseUrl has to be an address, so ${DEFAULT_CONFIG.apiBaseUrl} is used`);
  }
  return DEFAULT_CONFIG.apiBaseUrl;
}

function parsePollInterval(raw: unknown, report: Report): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= MIN_POLL_INTERVAL_MS) return raw;
  if (raw !== undefined) {
    report(
      `pollIntervalMs has to be a number from ${MIN_POLL_INTERVAL_MS}, ` +
        `so ${DEFAULT_CONFIG.pollIntervalMs} is used`,
    );
  }
  return DEFAULT_CONFIG.pollIntervalMs;
}

function parseThresholds(raw: unknown, report: Report): StatusThresholds {
  const limits = toObject(raw, 'thresholds', report);
  reportUnknown(limits, LIMIT_NAMES, 'thresholds.', report);

  const parsed = LIMIT_NAMES.map((name) => [name, parseLimit(name, limits[name], report)]);
  return Object.fromEntries(parsed) as StatusThresholds;
}

// Either number may be left out, and then has its default.
function parseLimit(name: LimitName, raw: unknown, report: Report) {
  const fallback = DEFAULT_STATUS_THRESHOLDS[name];
  const limit = toObject(raw, `thresholds.${name}`, report);
  const read = (side: 'warning' | 'critical') => {
    const value = limit[side];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
    if (value !== undefined) {
      report(`thresholds.${name}.${side} has to be a number from 0, so ${fallback[side]} is used`);
    }
    return fallback[side];
  };

  const thresholds = { warning: read('warning'), critical: read('critical') };
  if (inOrder(name, thresholds)) return thresholds;
  // Used as they are, they would turn every green on the board into a red.
  report(`thresholds.${name} has warning and critical the wrong way round, so the default is used`);
  return fallback;
}
