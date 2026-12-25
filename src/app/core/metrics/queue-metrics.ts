import { Queue } from '../models';
import { Metric } from './metric';

// Every number about one queue, by its name in config.json. A new one needs nothing more
// than a description here. What matters most comes first: a table leaves out from the
// end what it has no room for.
export const QUEUE_FIELDS = {
  'in-queue': {
    label: 'In queue',
    kind: 'count',
    read: (queue) => queue.callsWaiting,
    limit: 'callsWaiting',
    now: true,
  },
  'current-wait': {
    label: 'Current wait',
    kind: 'duration',
    read: (queue) => queue.currentWaitSeconds,
    limit: 'currentWaitSeconds',
    now: true,
  },
  ready: {
    label: 'Ready',
    kind: 'count',
    read: (queue) => queue.agentStates.ready,
  },
  sla: {
    label: 'SLA',
    kind: 'percent',
    read: (queue) => queue.slaPercent,
    limit: 'slaPercent',
  },
  abandons: {
    label: 'Abandons',
    kind: 'count',
    read: (queue) => queue.abandonedCalls,
    of: (queue) => queue.totalCalls,
    limit: 'abandonedRatio',
  },
  handled: {
    label: 'Handled',
    kind: 'count',
    read: (queue) => queue.handledCalls,
    of: (queue) => queue.totalCalls,
  },
  inbound: {
    label: 'Inbound',
    kind: 'count',
    read: (queue) => queue.totalCalls,
  },
  'longest-wait': {
    label: 'Longest wait',
    kind: 'duration',
    read: (queue) => queue.maxWaitSeconds,
  },
  'talk-time': {
    label: 'AVG Talk Time',
    kind: 'duration',
    read: (queue) => queue.avgTalkSeconds,
  },
} satisfies Record<string, Metric<Queue>>;
