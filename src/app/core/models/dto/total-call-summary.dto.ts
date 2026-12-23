// Matches TotalCallSummary.json (mock mode) and the BFF's /total-call-summary
// response. Talk times are in seconds. PROVISIONAL: which period the totals cover
// is not confirmed, see docs/ARCHITECTURE.md §11.
export interface TotalCallSummaryDto {
  inboundTotalCalls: number;
  inboundTotalTalkTime: number;
  outboundTotalCalls: number;
  outboundTotalTalkTime: number;
}
