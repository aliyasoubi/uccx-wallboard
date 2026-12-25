import { ResourceKey } from '../data-access/resources';
import { LimitName } from '../policies/status-thresholds.policy';
import { Report, reportUnknown, toObject } from './parsing';

interface ModuleInfo {
  title: string;
  /** The data it shows. Decides what is requested, and when its card is stale. */
  uses: ResourceKey[];
  /** True to share the column's spare height, false to be as tall as its content. */
  fill: boolean;
  /** What it can show, in the default order: the name in config.json and the label. */
  fields: Record<string, string>;
  /** Fields that show only when a company asks for them. */
  optional?: string[];
  /** Which numbers in it can turn amber or red. */
  limits: LimitName[];
  /** Each of its cards has a name of its own, so the title rarely shows. */
  namesItsCards?: boolean;
}

// Every module a board can show. The name is the one used in config.json, and also
// the folder in src/app/modules/. To add one: describe it here, then give it a
// @case in board.component.html. The build fails until both are done, and the
// board editor needs nothing more.
export const MODULES = {
  'calls-summary': {
    title: 'Calls Summary',
    uses: ['callSummary', 'outboundCalls'],
    fill: false,
    fields: {
      incoming: 'Incoming',
      outbound: 'Outbound',
      answered: 'Answered',
      abandoned: 'Abandoned',
    },
    limits: ['abandonedRatio'],
  },
  'top-agents': {
    title: 'Top Agents',
    uses: ['agents'],
    fill: false,
    fields: { inbound: 'Inbound', outbound: 'Outbound' },
    limits: [],
  },
  sla: {
    title: 'SLA',
    uses: ['serviceMetrics'],
    fill: true,
    fields: {},
    limits: ['slaPercent'],
  },
  csat: {
    title: 'CSAT',
    uses: ['serviceMetrics'],
    fill: true,
    fields: {},
    limits: ['csatScore'],
  },
  kpi: {
    title: 'KPI Metrics',
    uses: ['callSummary', 'serviceMetrics'],
    fill: false,
    fields: { fcr: 'FCR', awd: 'AWD', aht: 'AHT', 'calls-in-queue': 'Calls in queue' },
    optional: ['calls-in-queue'],
    limits: ['fcrPercent', 'avgWaitSeconds', 'avgTalkSeconds', 'callsWaiting'],
  },
  queues: {
    title: 'Queues',
    uses: ['queues'],
    fill: true,
    fields: {
      'in-queue': 'In queue',
      'current-wait': 'Current wait',
      inbound: 'Inbound',
      handled: 'Handled',
      abandons: 'Abandons',
      'longest-wait': 'Longest wait',
      'talk-time': 'AVG Talk Time',
      ready: 'Ready',
      sla: 'SLA',
    },
    limits: ['callsWaiting', 'currentWaitSeconds', 'abandonedRatio', 'slaPercent'],
    namesItsCards: true,
  },
  'agent-state': {
    title: 'Agent State',
    uses: ['agentStateSummary'],
    fill: false,
    fields: {},
    limits: [],
  },
  'agent-of-month': {
    title: 'Agent of the Month',
    uses: ['agentsOfMonth'],
    fill: false,
    fields: {},
    limits: [],
  },
  'call-totals': {
    title: 'Total Calls',
    uses: ['callTotals'],
    fill: false,
    fields: {
      inbound: 'Inbound',
      outbound: 'Outbound',
      'talk-in': 'Talk in',
      'talk-out': 'Talk out',
    },
    limits: [],
  },
  'agent-summary': {
    title: 'Agent Summary',
    uses: ['agents'],
    fill: true,
    fields: {},
    limits: [],
  },
} satisfies Record<string, ModuleInfo>;

export type ModuleName = keyof typeof MODULES;
export type FieldOf<N extends ModuleName> = keyof (typeof MODULES)[N]['fields'] & string;

export const MODULE_NAMES = Object.keys(MODULES) as ModuleName[];

export function moduleInfo(name: ModuleName): ModuleInfo {
  return MODULES[name];
}

/** What a company can change inside a module. */
export interface ModuleSettings<Field extends string = string> {
  title: string;
  /** What shows, in this order. */
  fields: readonly Field[];
  /** What each field is called, also the ones that don't show. */
  labels: Readonly<Record<Field, string>>;
}

export type AllModuleSettings = { [N in ModuleName]: ModuleSettings<FieldOf<N>> };

function forEachModule(settings: (name: ModuleName) => ModuleSettings): AllModuleSettings {
  return Object.fromEntries(
    MODULE_NAMES.map((name) => [name, settings(name)]),
  ) as unknown as AllModuleSettings;
}

export const DEFAULT_MODULE_SETTINGS = forEachModule((name) => {
  const { title, fields, optional = [] } = moduleInfo(name);
  return {
    title,
    fields: Object.keys(fields).filter((field) => !optional.includes(field)),
    labels: fields,
  };
});

/** The "modules" block of a config file. */
export function parseModuleSettings(raw: unknown, report: Report): AllModuleSettings {
  const modules = toObject(raw, 'modules', report);
  reportUnknown(modules, MODULE_NAMES, 'modules.', report);

  return forEachModule((name) => {
    const path = `modules.${name}`;
    const settings = toObject(modules[name], path, report);
    reportUnknown(settings, ['title', 'fields', 'labels'], `${path}.`, report);
    return {
      title: parseTitle(settings['title'], DEFAULT_MODULE_SETTINGS[name].title, path, report),
      fields: parseFields(name, settings['fields'], report),
      labels: parseLabels(name, settings['labels'], report),
    };
  });
}

export function parseTitle(raw: unknown, fallback: string, path: string, report: Report): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (raw !== undefined) report(`${path}.title has to be text, so the default is used`);
  return fallback;
}

function parseFields(name: ModuleName, raw: unknown, report: Report): readonly string[] {
  const fallback = DEFAULT_MODULE_SETTINGS[name].fields;
  if (raw === undefined) return fallback;

  const known = Object.keys(MODULES[name].fields);
  const wanted = [...new Set(Array.isArray(raw) ? raw : [])];
  const fields = wanted.filter((field) => known.includes(field));
  if (wanted.length === 0) {
    report(`modules.${name}.fields has to list something to show, so the default is used`);
  } else if (fields.length < wanted.length) {
    report(
      `modules.${name}.fields has something unknown (${JSON.stringify(raw)}), which is ignored. ` +
        `Known: ${known.join(', ') || 'none, this module has no fields'}`,
    );
  }
  return fields.length > 0 ? fields : fallback;
}

function parseLabels(name: ModuleName, raw: unknown, report: Report): Record<string, string> {
  const usual = moduleInfo(name).fields;
  const path = `modules.${name}.labels`;
  const labels = toObject(raw, path, report);
  reportUnknown(labels, Object.keys(usual), `${path}.`, report);

  return Object.fromEntries(
    Object.entries(usual).map(([field, label]) => {
      const wanted = labels[field];
      if (typeof wanted === 'string' && wanted.trim()) return [field, wanted.trim()];
      if (wanted !== undefined) report(`${path}.${field} has to be text, so "${label}" is used`);
      return [field, label];
    }),
  );
}
