import { AgentStateSummary } from '../../models';
import { number } from './checks';

export interface AgentStateCountsDto {
  total: number;
  ready: number;
  talking: number;
  notReady: number;
}

export function mapAgentStateSummary(dto: AgentStateCountsDto): AgentStateSummary {
  return {
    total: number(dto.total, 'total'),
    ready: number(dto.ready, 'ready'),
    talking: number(dto.talking, 'talking'),
    notReady: number(dto.notReady, 'notReady'),
  };
}
