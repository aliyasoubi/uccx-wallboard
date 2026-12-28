import { AgentStateSummary } from './agent.model';

// PROVISIONAL: what the backend means by the three times below is not confirmed
// (docs/ARCHITECTURE.md §10). Null is a number that the backend doesn't have.
export interface Queue {
  name: string;
  totalCalls: number;
  handledCalls: number;
  abandonedCalls: number;
  avgWaitSeconds: number | null;
  callsWaiting: number;
  agentStates: AgentStateSummary;
  /** The longest a caller is waiting right now. */
  currentWaitSeconds: number | null;
  /** The longest any caller has waited. */
  maxWaitSeconds: number | null;
  avgTalkSeconds: number | null;
  slaPercent: number | null;
}
