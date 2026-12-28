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
