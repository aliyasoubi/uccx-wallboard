// A response is only taken for what it is after a look at each value the board uses. One of
// the wrong shape fails as a whole, like a request without an answer: the last good numbers
// stay, and are marked as old when it goes on. Taken as it is, it would replace them with
// nothing and still count as fresh.

export function list<T>(value: T[], name: string): T[] {
  if (Array.isArray(value)) return value;
  throw wrong(name, 'a list', value);
}

/** For what something is recognized by, so it can't be empty. */
export function text(value: string, name: string): string {
  if (typeof value === 'string' && value.trim()) return value;
  throw wrong(name, 'text', value);
}

/** Null when it is left out or empty. */
export function optionalText(value: string | null | undefined, name: string): string | null {
  const isLeftOut = value === undefined || value === null;
  if (isLeftOut || (typeof value === 'string' && !value.trim())) return null;
  return text(value, name);
}

/** For a count or a total. There always is one, also when it is 0. */
export function number(value: number, name: string): number {
  if (Number.isFinite(value)) return value;
  throw wrong(name, 'a number', value);
}

/** For an average or a score. Null before the first call of the day, when there is nothing
 * yet to take it from. It shows as a dash. */
export function reading(value: number | null, name: string): number | null {
  return value === null ? null : number(value, name);
}

/** For a PROVISIONAL field (docs/ARCHITECTURE.md §10), which may turn out to have another
 * name. That should cost a dash, and not all the numbers beside it. */
export function provisional(value: number | null | undefined, name: string): number | null {
  return reading(value ?? null, name);
}

function wrong(name: string, expected: string, value: unknown): Error {
  return new Error(`"${name}" has to be ${expected}, and is ${JSON.stringify(value)}`);
}
