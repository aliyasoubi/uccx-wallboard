import { AgentStateSummary } from '../../models';

export interface AgentStateCountsDto {
  total: number;
  ready: number;
  talking: number;
  notReady: number;
}

export function mapAgentStateSummary(dto: AgentStateCountsDto): AgentStateSummary {
  return { total: dto.total, ready: dto.ready, talking: dto.talking, notReady: dto.notReady };
}
