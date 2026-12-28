import { CallTotals } from '../../models';
import { number } from './checks';

// Talk times are in seconds. PROVISIONAL: which period the totals cover is not
// confirmed (docs/ARCHITECTURE.md §10).
export interface TotalCallSummaryDto {
  inboundTotalCalls: number;
  inboundTotalTalkTime: number;
  outboundTotalCalls: number;
  outboundTotalTalkTime: number;
}

export function mapCallTotals(dto: TotalCallSummaryDto): CallTotals {
  return {
    inboundCalls: number(dto.inboundTotalCalls, 'inboundTotalCalls'),
    inboundTalkSeconds: number(dto.inboundTotalTalkTime, 'inboundTotalTalkTime'),
    outboundCalls: number(dto.outboundTotalCalls, 'outboundTotalCalls'),
    outboundTalkSeconds: number(dto.outboundTotalTalkTime, 'outboundTotalTalkTime'),
  };
}
