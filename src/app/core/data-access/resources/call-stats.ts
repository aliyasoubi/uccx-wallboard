import { CallSummary } from '../../models';
import { number, reading } from './checks';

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
    totalCalls: number(dto.totalCalls, 'totalCalls'),
    handledCalls: number(dto.handledCalls, 'handledCalls'),
    abandonedCalls: number(dto.abandonedCalls, 'abandonedCalls'),
    avgWaitSeconds: reading(dto.avgWaitDuration, 'avgWaitDuration'),
    // PROVISIONAL: shows as "AHT", but is the time to talk and not the time to handle a call
    // (avgHandleDuration). Which one is meant is not confirmed (docs/ARCHITECTURE.md §10).
    avgTalkSeconds: reading(dto.avgTalkDuration, 'avgTalkDuration'),
    callsWaiting: number(dto.waitingCalls, 'waitingCalls'),
  };
}

// The backend's own total. Adding up the agent list would leave out everyone who
// has logged out.
export function mapOutboundCalls(dto: OutboundCallStatsDto): number {
  return number(dto.totalCalls, 'totalCalls');
}
