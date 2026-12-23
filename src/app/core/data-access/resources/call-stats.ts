import { CallSummary } from '../../models';

/** Also the shape of a queue's own calls, see queues.ts. */
export interface InboundCallStatsDto {
  totalTalkDuration: number;
  avgTalkDuration: number;
  maxTalkDuration: number;

  avgWaitDuration: number;
  maxWaitDuration: number;

  avgHandleDuration: number;

  totalCalls: number;
  handledCalls: number;
  abandonedCalls: number;
  waitingCalls: number;
}

/** Narrower than inbound: an outbound call has no queue, so nobody waits or gives up. */
export interface OutboundCallStatsDto {
  totalTalkDuration: number;
  avgTalkDuration: number;
  maxTalkDuration: number;

  totalCalls: number;
}

export function mapCallSummary(dto: InboundCallStatsDto): CallSummary {
  return {
    totalCalls: dto.totalCalls,
    handledCalls: dto.handledCalls,
    abandonedCalls: dto.abandonedCalls,
    avgWaitSeconds: dto.avgWaitDuration,
    avgTalkSeconds: dto.avgTalkDuration,
    callsWaiting: dto.waitingCalls,
  };
}

// The backend's own total. Adding up the agent list would leave out everyone who
// has logged out.
export function mapOutboundCalls(dto: OutboundCallStatsDto): number {
  return dto.totalCalls;
}
