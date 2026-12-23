import { AgentOfMonthDto } from '../models/dto';
import { Agent, AgentOfMonth } from '../models/domain';

// The roster is only a fallback for a response without names. A winner who is off
// shift isn't on it, so on its own it can't be relied on to know them.
export function mapAgentsOfMonth(dtos: AgentOfMonthDto[], roster: Agent[]): AgentOfMonth[] {
  return dtos.map((dto) => ({
    agentId: dto.agentID,
    name: dto.name || (roster.find((agent) => agent.id === dto.agentID)?.name ?? null),
    photoUrl: dto.photoUrl || null,
  }));
}
