import { Agent, AgentOfMonth } from '../../models';
import { optionalText, text } from './checks';

export interface AgentOfMonthDto {
  agentID: string;
  /** Missing from the older response, which was a single winner with only an ID. */
  name?: string;
  photoUrl: string; // often empty
}

/** Best first. Takes a list, or the single winner of the older response. */
export function mapAgentsOfMonth(dto: AgentOfMonthDto[] | AgentOfMonthDto): AgentOfMonth[] {
  return [dto].flat().map((winner) => ({
    agentId: text(winner.agentID, 'agentID'),
    name: optionalText(winner.name, 'name'),
    photoUrl: optionalText(winner.photoUrl, 'photoUrl'),
  }));
}

// Only a fallback for a response without names: a winner who is off shift isn't
// in the agent list.
export function withNamesFrom(agents: Agent[], winners: AgentOfMonth[]): AgentOfMonth[] {
  return winners.map((winner) => ({
    ...winner,
    name: winner.name ?? agents.find((agent) => agent.id === winner.agentId)?.name ?? null,
  }));
}
