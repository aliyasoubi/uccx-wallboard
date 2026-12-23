import { Queue } from '../../models';
import { AgentStateCountsDto, mapAgentStateSummary } from './agent-state';
import { InboundCallStatsDto } from './call-stats';
import { CustomerServiceMetricsDto } from './service-metrics';

/** UCCX calls a queue a CSQ, a contact service queue. */
export interface CsqDto {
  name: string;
  callStats: InboundCallStatsDto;
  agentStateCounts: AgentStateCountsDto;
  // PROVISIONAL, like the wait times: see docs/ARCHITECTURE.md §10.
  serviceMetrics: CustomerServiceMetricsDto;
  timings: QueueTimingStatsDto;
}

export interface QueueTimingStatsDto {
  currentWaitDuration: number; // seconds
}

export function mapQueue(dto: CsqDto): Queue {
  return {
    name: dto.name,
    totalCalls: dto.callStats.totalCalls,
    handledCalls: dto.callStats.handledCalls,
    abandonedCalls: dto.callStats.abandonedCalls,
    avgWaitSeconds: dto.callStats.avgWaitDuration,
    callsWaiting: dto.callStats.waitingCalls,
    agentStates: mapAgentStateSummary(dto.agentStateCounts),
    currentWaitSeconds: dto.timings.currentWaitDuration,
    maxWaitSeconds: dto.callStats.maxWaitDuration,
    avgTalkSeconds: dto.callStats.avgHandleDuration,
    slaPercent: dto.serviceMetrics.sla,
  };
}

export function mapQueues(dtos: CsqDto[]): Queue[] {
  return dtos.map(mapQueue);
}
