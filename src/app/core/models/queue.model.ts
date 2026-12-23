import { AgentStateSummary } from './agent.model';

// PROVISIONAL: what the backend means by the three times below is not confirmed
// (docs/ARCHITECTURE.md §10).
export interface Queue {
  name: string;
  totalCalls: number;
  handledCalls: number;
  abandonedCalls: number;
  avgWaitSeconds: number;
  callsWaiting: number;
  agentStates: AgentStateSummary;
  /** The longest a caller is waiting right now. */
  currentWaitSeconds: number;
  /** The longest any caller has waited. */
  maxWaitSeconds: number;
  avgTalkSeconds: number;
  slaPercent: number;
}
