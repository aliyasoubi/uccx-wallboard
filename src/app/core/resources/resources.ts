import { mapAgentStateSummary } from './agent-state';
import { mapAgents } from './agents';
import { mapAgentsOfMonth } from './agents-of-month';
import { mapCallSummary, mapOutboundCalls } from './call-stats';
import { mapCallTotals } from './call-totals';
import { mapQueues } from './queues';
import { mapServiceMetrics } from './service-metrics';

interface Resource<T> {
  /** For the board editor. */
  label: string;
  /** After apiBaseUrl. A company can change it in its config.json. */
  path: string;
  /** A sample response in assets/fixtures, see SampleDataSource. */
  fixture: string;
  map: (response: unknown) => T;
}

// The type of a response is only what the backend promised. Its mapper looks at each value
// it uses, with resources/checks.ts.
function resource<Dto, T>(
  label: string,
  path: string,
  fixture: string,
  map: (dto: Dto) => T,
): Resource<T> {
  return { label, path, fixture, map: (response) => map(response as Dto) };
}

// Everything the board can ask the backend for. A new data source is one line
// here, plus a file in resources/ that describes the response and translates it.
// The client, the store and the "stale" marks work from this table.
export const RESOURCES = {
  agents: resource('Agents', '/agents', 'AgentStates.json', mapAgents),
  callSummary: resource(
    'Calls summary',
    '/inbound-call-stats',
    'InboundCallStats.json',
    mapCallSummary,
  ),
  outboundCalls: resource(
    'Outbound calls',
    '/outbound-call-stats',
    'OutboundCallStats.json',
    mapOutboundCalls,
  ),
  callTotals: resource(
    'Total calls',
    '/total-call-summary',
    'TotalCallSummary.json',
    mapCallTotals,
  ),
  serviceMetrics: resource(
    'SLA, CSAT and FCR',
    '/service-metrics',
    'CustomerServiceMetrics.json',
    mapServiceMetrics,
  ),
  agentStateSummary: resource(
    'Agent states',
    '/agent-state-counts',
    'AgentStateStats.json',
    mapAgentStateSummary,
  ),
  queues: resource('Queues', '/csqs', 'CsqStats.json', mapQueues),
  agentsOfMonth: resource(
    'Agents of the month',
    '/agent-of-month',
    'AgentOfMonth.json',
    mapAgentsOfMonth,
  ),
};

export type ResourceKey = keyof typeof RESOURCES;

export type BoardData = { [K in ResourceKey]: ReturnType<(typeof RESOURCES)[K]['map']> };

/** One poll. Null means that request failed; a key that is missing was not requested. */
export interface Snapshot {
  data: { [K in ResourceKey]?: BoardData[K] | null };
  fetchedAt: Date;
}
