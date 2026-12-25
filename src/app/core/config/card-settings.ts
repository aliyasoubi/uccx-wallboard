import { LimitName, StatusThresholds } from '../policies/status-thresholds.policy';
import { parseLimits } from './limits';
import { CardName, isCardName, isMetric, MODULE_NAMES, moduleInfo } from './modules';
import { Report, reportUnknown, toObject } from './parsing';

/** What a company can change about one card. */
export interface CardSettings {
  title: string;
  /** What shows, in this order. */
  fields: readonly string[];
  /** What each field is called, also the ones that don't show. */
  labels: Readonly<Record<string, string>>;
  /** The value of each of the module's choices. */
  choices: Readonly<Record<string, string>>;
  /** Only these queues, in this order. Empty for all that there are. */
  only: readonly string[];
  /** Limits for this card alone. The other ones are those of the company. */
  limits: Partial<StatusThresholds>;
}

/** By the name of the card. A card without settings of its own is not in it. */
export type AllCardSettings = Readonly<Record<string, CardSettings>>;

export function defaultSettings(card: CardName): CardSettings {
  const { title, fields, optional = [], choices = {} } = moduleInfo(card);
  return {
    title,
    fields: Object.keys(fields).filter((field) => !optional.includes(field)),
    labels: mapValues(fields, ({ label }) => label),
    choices: mapValues(choices, ({ values }) => Object.keys(values)[0]),
    only: [],
    limits: {},
  };
}

export function settingsOf(all: AllCardSettings, card: CardName): CardSettings {
  return all[card] ?? defaultSettings(card);
}

/** The limits that can turn a number on this card amber or red. */
export function limitsIn(card: CardName): LimitName[] {
  const fields = Object.values(moduleInfo(card).fields);
  return [...new Set(fields.flatMap((field) => (isMetric(field) && field.limit) || []))];
}

/** The "modules" block of a config file. */
export function parseCardSettings(
  raw: unknown,
  thresholds: StatusThresholds,
  report: Report,
): AllCardSettings {
  const blocks = toObject(raw, 'modules', report);
  const cards = Object.keys(blocks).filter((name) => {
    if (isCardName(name)) return true;
    report(`modules.${name} is not known, so it is ignored. Known: ${MODULE_NAMES.join(', ')}`);
    return false;
  }) as CardName[];
  return Object.fromEntries(
    cards.map((card) => [card, parseCard(card, blocks[card], thresholds, report)]),
  );
}

function parseCard(
  card: CardName,
  raw: unknown,
  thresholds: StatusThresholds,
  report: Report,
): CardSettings {
  const path = `modules.${card}`;
  const { choices = {}, each } = moduleInfo(card);
  const usual = defaultSettings(card);
  const block = toObject(raw, path, report);
  const known = ['title', 'fields', 'labels', 'limits', ...(each ? ['only'] : [])];
  reportUnknown(block, [...known, ...Object.keys(choices)], `${path}.`, report);

  return {
    title: parseText(block['title'], usual.title, `${path}.title`, report),
    fields: parseFields(card, block['fields'], report),
    labels: parseLabels(card, block['labels'], report),
    choices: mapValues(choices, ({ values }, name) => {
      const value = block[name];
      if (typeof value === 'string' && Object.hasOwn(values, value)) return value;
      if (value !== undefined) {
        const options = Object.keys(values).join(', ');
        report(`${path}.${name} has to be one of ${options}, so ${usual.choices[name]} is used`);
      }
      return usual.choices[name];
    }),
    only: each ? parseNames(block['only'], `${path}.only`, report) : [],
    limits: parseLimits(block['limits'], `${path}.limits`, limitsIn(card), thresholds, report),
  };
}

export function parseText(raw: unknown, fallback: string, path: string, report: Report): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (raw !== undefined) report(`${path} has to be text, so "${fallback}" is used`);
  return fallback;
}

function parseFields(card: CardName, raw: unknown, report: Report): readonly string[] {
  const fallback = defaultSettings(card).fields;
  if (raw === undefined) return fallback;

  const known = Object.keys(moduleInfo(card).fields);
  const wanted = [...new Set(Array.isArray(raw) ? raw : [])];
  const fields = wanted.filter((field) => known.includes(field));
  if (wanted.length === 0) {
    report(`modules.${card}.fields has to list something to show, so the default is used`);
  } else if (fields.length < wanted.length) {
    report(
      `modules.${card}.fields has something unknown (${JSON.stringify(raw)}), which is ignored. ` +
        `Known: ${known.join(', ') || 'none, this module has no fields'}`,
    );
  }
  return fields.length > 0 ? fields : fallback;
}

function parseLabels(card: CardName, raw: unknown, report: Report): Record<string, string> {
  const usual = defaultSettings(card).labels;
  const path = `modules.${card}.labels`;
  const labels = toObject(raw, path, report);
  reportUnknown(labels, Object.keys(usual), `${path}.`, report);
  return mapValues(usual, (label, field) =>
    parseText(labels[field], label, `${path}.${field}`, report),
  );
}

// Names from the backend, which the board can't check: a queue may only open tomorrow.
function parseNames(raw: unknown, path: string, report: Report): readonly string[] {
  if (raw === undefined) return [];
  const names = Array.isArray(raw) ? raw.filter((name) => typeof name === 'string') : [];
  if (names.length === 0) report(`${path} has to list names, so all are shown`);
  return [...new Set(names)];
}

/** The opposite of parseCardSettings(). Leaves out what is as usual. */
export function toCardSettingsFile(all: AllCardSettings): object | undefined {
  const blocks = Object.entries(all).flatMap(([name, settings]) => {
    const { choices, labels, ...rest } = settings;
    const {
      choices: usualChoices,
      labels: usualLabels,
      ...usual
    } = defaultSettings(name as CardName);
    // A label that was cleared in the board editor is back to the usual one.
    const named = Object.fromEntries(Object.entries(labels).filter(([, label]) => label.trim()));
    const block = {
      ...changedOnly<object>(rest, usual),
      ...changedOnly(choices, usualChoices),
      labels: changedOnly(named, usualLabels),
    };
    return Object.values(block).some((value) => value !== undefined) ? [[name, block]] : [];
  });
  return blocks.length > 0 ? Object.fromEntries(blocks) : undefined;
}

/** What differs from the usual, or undefined when nothing does. */
export function changedOnly<T extends object>(values: T, usual: T): Partial<T> | undefined {
  const changed = (Object.keys(values) as (keyof T)[]).filter(
    (key) => JSON.stringify(values[key]) !== JSON.stringify(usual[key]),
  );
  if (changed.length === 0) return undefined;
  return Object.fromEntries(changed.map((key) => [key, values[key]])) as Partial<T>;
}

function mapValues<V, R>(
  source: Readonly<Record<string, V>>,
  change: (value: V, key: string) => R,
): Record<string, R> {
  return Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, change(value, key)]),
  );
}
