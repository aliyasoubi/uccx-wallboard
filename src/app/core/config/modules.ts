import { CALLS } from '../metrics/call-metrics';
import { Metric } from '../metrics/metric';
import { QUEUE_FIELDS } from '../metrics/queue-metrics';
import { Severity } from '../models';
import { BoardData, ResourceKey } from '../resources/resources';

/** Something a company can show or leave out: a number, or another part of a card. */
export type Field = Metric<never> | { label: string };

/** One more thing that a company can choose. The first value is the usual one. */
export interface Choice {
  label: string;
  /** The value in config.json, and what the board editor calls it. */
  values: Record<string, string>;
}

export interface Each {
  label: string;
  of: (data: Partial<BoardData>) => { name: string }[] | undefined;
}

export interface ModuleInfo {
  title: string;
  /** Tabler icon class. */
  icon: string;
  /** Which component draws it, see board.component.html. */
  look:
    | 'numbers'
    | 'gauge'
    | 'queues'
    | 'agent-summary'
    | 'agent-state'
    | 'agent-of-month'
    | 'top-agents';
  /** True to share the column's spare height, false to be as tall as its content. */
  fill: boolean;
  /** What it can show, in the usual order, by the name in config.json. */
  fields: Record<string, Field>;
  /** Fields that show only when a company asks for them. */
  optional?: string[];
  /** The data it needs besides that of its fields. */
  uses?: ResourceKey[];
  /** What there is one card or row for each of. A company can choose which ones. */
  each?: Each;
  choices?: Record<string, Choice>;
  /** For a gauge: where its scale ends, and its word for each severity. */
  gauge?: { max: number; words: Record<Severity, string> };
}

// Every module a board can show. The name is the one used in config.json. A module that
// is a card of numbers or a gauge is only a description here. For another one, also
// write a component and give it a @case in board.component.html. The board editor needs
// nothing more either way.
export const MODULES = {
  'calls-summary': {
    title: 'Calls Summary',
    icon: 'ti-phone-call',
    look: 'numbers',
    fill: false,
    fields: {
      incoming: CALLS.incoming,
      outbound: CALLS.outbound,
      answered: CALLS.answered,
      abandoned: CALLS.abandoned,
    },
  },
  'top-agents': {
    title: 'Top Agents',
    icon: 'ti-user-star',
    look: 'top-agents',
    fill: false,
    fields: { inbound: { label: 'Inbound' }, outbound: { label: 'Outbound' } },
    uses: ['agents'],
  },
  sla: {
    title: 'SLA',
    icon: 'ti-shield-check',
    look: 'gauge',
    fill: true,
    fields: { sla: CALLS.sla },
    gauge: {
      max: 100,
      words: { normal: 'On target', warning: 'At risk', critical: 'Breached' },
    },
  },
  csat: {
    title: 'CSAT',
    icon: 'ti-mood-smile',
    look: 'gauge',
    fill: true,
    fields: { csat: CALLS.csat },
    gauge: { max: 5, words: { normal: 'Satisfied', warning: 'Slipping', critical: 'Poor' } },
  },
  kpi: {
    title: 'KPI Metrics',
    icon: 'ti-chart-bar',
    look: 'numbers',
    fill: false,
    fields: {
      fcr: CALLS.fcr,
      awd: CALLS.awd,
      aht: CALLS.aht,
      'calls-in-queue': CALLS['calls-in-queue'],
    },
    optional: ['calls-in-queue'],
  },
  numbers: {
    title: 'Our Numbers',
    icon: 'ti-sparkles',
    look: 'numbers',
    fill: false,
    fields: CALLS,
    optional: Object.keys(CALLS).filter((name) => !['incoming', 'answered', 'sla'].includes(name)),
  },
  queues: {
    title: 'Queues',
    icon: 'ti-list-details',
    look: 'queues',
    fill: true,
    fields: QUEUE_FIELDS,
    uses: ['queues'],
    each: { label: 'Queues', of: ({ queues }) => queues },
    choices: {
      view: {
        label: 'Show as',
        values: { auto: 'What fits best', cards: 'Cards', table: 'Table, worst first' },
      },
    },
  },
  'agent-state': {
    title: 'Agent State',
    icon: 'ti-users-group',
    look: 'agent-state',
    fill: false,
    fields: {},
    uses: ['agentStateSummary'],
  },
  'agent-of-month': {
    title: 'Agent of the Month',
    icon: 'ti-trophy',
    look: 'agent-of-month',
    fill: false,
    fields: {},
    uses: ['agentsOfMonth'],
  },
  'call-totals': {
    title: 'Total Calls',
    icon: 'ti-sum',
    look: 'numbers',
    fill: false,
    fields: {
      inbound: { ...CALLS['total-inbound'], label: 'Inbound' },
      outbound: { ...CALLS['total-outbound'], label: 'Outbound' },
      'talk-in': { ...CALLS['total-talk-in'], label: 'Talk in' },
      'talk-out': { ...CALLS['total-talk-out'], label: 'Talk out' },
    },
  },
  'agent-summary': {
    title: 'Agent Summary',
    icon: 'ti-users',
    look: 'agent-summary',
    fill: true,
    fields: {},
    uses: ['agents'],
    choices: {
      order: {
        label: 'Order',
        values: { state: 'By state: who is ready comes first', given: 'As the backend sends it' },
      },
    },
  },
} satisfies Record<string, ModuleInfo>;

export type ModuleName = keyof typeof MODULES;

/** A module on a board. A second card of the same one has a name after a colon, such
 * as `queues:vip`, and settings of its own under that name. */
export type CardName = ModuleName | `${ModuleName}:${string}`;

export const MODULE_NAMES = Object.keys(MODULES) as ModuleName[];

export function isCardName(raw: unknown): raw is CardName {
  if (typeof raw !== 'string') return false;
  const [module, ...rest] = raw.split(':');
  return (
    (MODULE_NAMES as string[]).includes(module) &&
    (rest.length === 0 || (rest.length === 1 && /^[\w-]+$/.test(rest[0])))
  );
}

export function moduleInfo(card: CardName): ModuleInfo {
  return MODULES[card.split(':', 1)[0] as ModuleName];
}

export function isMetric(field: Field): field is Metric<never> {
  return 'read' in field;
}
