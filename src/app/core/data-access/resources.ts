import { mapAgentStateSummary } from './resources/agent-state';
import { mapAgents } from './resources/agents';
import { mapAgentsOfMonth } from './resources/agents-of-month';
import { mapCallSummary, mapOutboundCalls } from './resources/call-stats';
import { mapCallTotals } from './resources/call-totals';
import { mapQueues } from './resources/queues';
import { mapServiceMetrics } from './resources/service-metrics';

interface Resource<T> {
  /** After apiBaseUrl. */
  path: string;
  /** A sample response in assets/fixtures, see SampleDataSource. */
  fixture: string;
  map: (response: unknown) => T;
}

// The type of a response is only what the backend promised. Its mapper looks at each value
// it uses, with resources/checks.ts.
function resource<Dto, T>(path: string, fixture: string, map: (dto: Dto) => T): Resource<T> {
  return { path, fixture, map: (response) => map(response as Dto) };
}

// Everything the board can ask the backend for. A new data source is one line
// here, plus a file in resources/ that describes the response and translates it.
// The client, the store and the "stale" marks work from this table.
export const RESOURCES = {
  agents: resource('/agents', 'AgentStates.json', mapAgents),
  callSummary: resource('/inbound-call-stats', 'InboundCallStats.json', mapCallSummary),
  outboundCalls: resource('/outbound-call-stats', 'OutboundCallStats.json', mapOutboundCalls),
  callTotals: resource('/total-call-summary', 'TotalCallSummary.json', mapCallTotals),
  serviceMetrics: resource('/service-metrics', 'CustomerServiceMetrics.json', mapServiceMetrics),
  agentStateSummary: resource('/agent-state-counts', 'AgentStateStats.json', mapAgentStateSummary),
  queues: resource('/csqs', 'CsqStats.json', mapQueues),
  agentsOfMonth: resource('/agent-of-month', 'AgentOfMonth.json', mapAgentsOfMonth),
};

export type ResourceKey = keyof typeof RESOURCES;

export type BoardData = { [K in ResourceKey]: ReturnType<(typeof RESOURCES)[K]['map']> };

/** One poll. Null means that request failed; a key that is missing was not requested. */
export interface Snapshot {
  data: { [K in ResourceKey]?: BoardData[K] | null };
  fetchedAt: Date;
}
