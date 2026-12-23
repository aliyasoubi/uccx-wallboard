// The board's own list of states. Components never compare the backend's text
// ("Not Ready"); the mapper in data-access/resources/agents.ts translates it.
export enum AgentStatus {
  Ready = 'ready',
  Talking = 'talking',
  NotReady = 'not-ready',
}

export interface Agent {
  id: string;
  name: string;
  status: AgentStatus;
  statusDurationSeconds: number;
  /** Why the agent is not ready, e.g. "Break". */
  reason: string | null;
  // Calls so far this shift.
  inboundCalls: number;
  outboundCalls: number;
}

export interface AgentStateSummary {
  total: number;
  ready: number;
  talking: number;
  notReady: number;
}

export interface AgentOfMonth {
  agentId: string;
  /** Null when neither the response nor the agent list has it. */
  name: string | null;
  photoUrl: string | null;
}
