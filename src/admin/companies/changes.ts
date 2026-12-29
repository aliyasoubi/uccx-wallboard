import { AllCardSettings } from '../../app/core/config/card-settings';
import { isObject } from '../../app/core/config/parsing';
import { Settings } from '../admin-api';
import { Subject, subjectOf } from './subject';

/** One thing that is not as it was. */
export interface Change extends Subject {
  /** In a few words, or empty for what no few words can say. */
  before: string;
  after: string;
}

/** What a list of changes calls a value that is not in a file. */
const USUAL = 'usual';
const MAX_LETTERS = 60;

/** What is different between two versions of the files of a company. */
export function changesBetween(
  before: Settings,
  after: Settings,
  modules: AllCardSettings,
): Change[] {
  const found = [
    ...differences(before.config, after.config),
    ...differences(before.server, after.server),
  ];
  const changes = found.map(({ path, ...values }) => ({ ...subjectOf(path, modules), ...values }));
  // Several new names on one card are one change for whoever reads it.
  return changes.filter(
    ({ label, card }, index) =>
      index === changes.findIndex((other) => other.label === label && other.card === card),
  );
}

interface Difference {
  path: string;
  before: string;
  after: string;
}

function differences(before: unknown, after: unknown, path = ''): Difference[] {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  const isBlock = isObject(before) || isObject(after);
  // Where the cards are is one thing. A list of moved rows would explain less than the plan.
  if (!isBlock || path === 'board' || isLimit(path)) {
    return [{ path, before: textOf(before, path), after: textOf(after, path) }];
  }
  const [a, b] = [before, after].map((value) => (isObject(value) ? value : {}));
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) =>
    differences(a[key], b[key], path ? `${path}.${key}` : key),
  );
}

function isLimit(path: string): boolean {
  return /^(thresholds|modules\.[^.]+\.limits)\.\w+$/.test(path);
}

function textOf(value: unknown, path: string): string {
  if (value === undefined || value === '') return USUAL;
  // The pages show seconds.
  if (path.endsWith('Ms')) return `${Number(value) / 1000}`;
  const text = typeof value === 'object' ? '' : String(value);
  return text.length <= MAX_LETTERS ? text : '';
}
