import { CallTotals } from '../../models';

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
    inboundCalls: dto.inboundTotalCalls,
    inboundTalkSeconds: dto.inboundTotalTalkTime,
    outboundCalls: dto.outboundTotalCalls,
    outboundTalkSeconds: dto.outboundTotalTalkTime,
  };
}
