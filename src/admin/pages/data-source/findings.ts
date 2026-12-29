import { CALLS } from '../../../app/core/metrics/call-metrics';
import { Metric } from '../../../app/core/metrics/metric';
import { QUEUE_FIELDS } from '../../../app/core/metrics/queue-metrics';
import { isNumber } from '../../../app/core/policies/status-thresholds.policy';
import { BoardData, ResourceKey, RESOURCES } from '../../../app/core/resources/resources';
import { Answer } from '../../admin-api';

/** What the answer of an API means for the board. */
export interface Finding {
  isFine: boolean;
  text: string;
  /** What the board makes of it, when it can use it. */
  data?: Partial<BoardData>;
}

/** Looks at an answer the way a board does, with the same mappers, and says what is wrong. */
export function findingOf({ key, status, body, problem, isOpen }: Answer): Finding {
  const wrong = (text: string): Finding => ({ isFine: false, text });
  if (status !== undefined && (status < 200 || status > 299))
    return wrong(`Answers with ${status}`);
  if (problem) return wrong(problem);
  // A browser would refuse it, whatever is in it.
  if (isOpen === false) return wrong('Does not let a board on another server ask (CORS)');
  try {
    const data: Partial<BoardData> = { [key]: RESOURCES[key].map(body) };
    const missing = withoutValue(key, data);
    const text = missing.length > 0 ? `OK, but nothing for ${missing.join(', ')}` : 'OK';
    return { isFine: true, text, data };
  } catch (error) {
    return wrong(`Has another format: ${reasonOf(error as Error)}`);
  }
}

/** The numbers that the board shows as a dash. That can be right, before the first call. */
function withoutValue(key: ResourceKey, data: Partial<BoardData>): string[] {
  const ofCalls = Object.values<Metric<Partial<BoardData>>>(CALLS)
    .filter(({ uses, read }) => uses === key && !isNumber(read(data)))
    .map(({ label }) => label);
  const queues = key === 'queues' ? (data.queues ?? []) : [];
  const ofQueues = Object.values<Metric<(typeof queues)[number]>>(QUEUE_FIELDS)
    .filter(({ read }) => queues.length > 0 && !queues.some((queue) => isNumber(read(queue))))
    .map(({ label }) => label);
  return [...new Set([...ofCalls, ...ofQueues])];
}

function reasonOf({ message }: Error): string {
  // What JavaScript says when a whole part is missing: "... (reading 'totalCalls')".
  const [, name] = message.match(/reading '(\w+)'/) ?? [];
  if (name) return `there is nothing to read "${name}" from`;
  return message.replace(/is undefined$/, 'is missing');
}
