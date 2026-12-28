import { Queue } from '../../models';
import { AgentStateCountsDto, mapAgentStateSummary } from './agent-state';
import { InboundCallStatsDto } from './call-stats';
import { list, number, provisional, reading, text } from './checks';
import { CustomerServiceMetricsDto } from './service-metrics';

/** UCCX calls a queue a CSQ, a contact service queue. */
export interface CsqDto {
  name: string;
  callStats: InboundCallStatsDto;
  agentStateCounts: AgentStateCountsDto;
  // PROVISIONAL, both of them: see docs/ARCHITECTURE.md §10.
  serviceMetrics?: CustomerServiceMetricsDto;
  timings?: QueueTimingStatsDto;
}

export interface QueueTimingStatsDto {
  currentWaitDuration: number; // seconds
}

export function mapQueue(dto: CsqDto): Queue {
  const { callStats, serviceMetrics, timings } = dto;
  return {
    name: text(dto.name, 'name'),
    totalCalls: number(callStats.totalCalls, 'totalCalls'),
    handledCalls: number(callStats.handledCalls, 'handledCalls'),
    abandonedCalls: number(callStats.abandonedCalls, 'abandonedCalls'),
    avgWaitSeconds: reading(callStats.avgWaitDuration, 'avgWaitDuration'),
    callsWaiting: number(callStats.waitingCalls, 'waitingCalls'),
    agentStates: mapAgentStateSummary(dto.agentStateCounts),
    currentWaitSeconds: provisional(timings?.currentWaitDuration, 'currentWaitDuration'),
    maxWaitSeconds: provisional(callStats.maxWaitDuration, 'maxWaitDuration'),
    avgTalkSeconds: provisional(callStats.avgHandleDuration, 'avgHandleDuration'),
    slaPercent: provisional(serviceMetrics?.sla, 'sla'),
  };
}

export function mapQueues(dtos: CsqDto[]): Queue[] {
  return list(dtos, 'queues').map(mapQueue);
}
