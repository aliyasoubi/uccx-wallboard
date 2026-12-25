import {
  inOrder,
  LimitName,
  StatusThresholds,
  Thresholds,
} from '../policies/status-thresholds.policy';
import { Report, reportUnknown, toObject } from './parsing';

/** Reads limits from a config file. Only the ones that are in it are in the result. A
 * side that is left out, or wrong, is as in `usual`. */
export function parseLimits(
  raw: unknown,
  path: string,
  known: readonly LimitName[],
  usual: StatusThresholds,
  report: Report,
): Partial<StatusThresholds> {
  const limits = toObject(raw, path, report);
  reportUnknown(limits, known, `${path}.`, report);
  return Object.fromEntries(
    known
      .filter((name) => limits[name] !== undefined)
      .map((name) => [
        name,
        parseLimit(name, limits[name], `${path}.${name}`, usual[name], report),
      ]),
  );
}

function parseLimit(
  name: LimitName,
  raw: unknown,
  path: string,
  usual: Thresholds,
  report: Report,
): Thresholds {
  const limit = toObject(raw, path, report);
  const read = (side: keyof Thresholds) => {
    const value = limit[side];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
    if (value !== undefined) {
      report(`${path}.${side} has to be a number from 0, so ${usual[side]} is used`);
    }
    return usual[side];
  };

  const thresholds = { warning: read('warning'), critical: read('critical') };
  if (inOrder(name, thresholds)) return thresholds;
  // Used as they are, they would turn every green on the board into a red.
  report(`${path} has warning and critical the wrong way round, so the default is used`);
  return usual;
}
