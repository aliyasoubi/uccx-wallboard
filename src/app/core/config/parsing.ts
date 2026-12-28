// A config file is written by hand, so nothing in it is trusted. Each mistake is
// reported and costs only the value it is in: the board always shows.

/** Receives one sentence for each mistake. */
export type Report = (problem: string) => void;

export function isObject(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw);
}

export function toObject(raw: unknown, path: string, report: Report): Record<string, unknown> {
  if (isObject(raw)) return raw;
  if (raw !== undefined) report(`${path} has to be an object in braces, so it is ignored`);
  return {};
}

export function toList(raw: unknown): unknown[] {
  return Array.isArray(raw) ? raw : [];
}

/** A misspelled name does nothing, which is hard to notice without being told. */
export function reportUnknown(
  raw: Record<string, unknown>,
  known: readonly string[],
  path: string,
  report: Report,
): void {
  for (const key of Object.keys(raw).filter((key) => !known.includes(key))) {
    report(`${path}${key} is not known, so it is ignored. Known: ${known.join(', ')}`);
  }
}

export function parseText(raw: unknown, fallback: string, path: string, report: Report): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (raw !== undefined) report(`${path} has to be text, so "${fallback}" is used`);
  return fallback;
}

/** What differs from the usual, or undefined when nothing does. */
export function changedOnly<T extends object>(values: T, usual: T): Partial<T> | undefined {
  const changed = (Object.keys(values) as (keyof T)[]).filter(
    (key) => JSON.stringify(values[key]) !== JSON.stringify(usual[key]),
  );
  if (changed.length === 0) return undefined;
  return Object.fromEntries(changed.map((key) => [key, values[key]])) as Partial<T>;
}
