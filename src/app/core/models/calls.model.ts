/** Inbound calls today. An average is null while there is nothing to take it from. */
export interface CallSummary {
  totalCalls: number;
  handledCalls: number;
  abandonedCalls: number;
  avgWaitSeconds: number | null;
  avgTalkSeconds: number | null;
  callsWaiting: number;
}

export interface CallTotals {
  inboundCalls: number;
  inboundTalkSeconds: number;
  outboundCalls: number;
  outboundTalkSeconds: number;
}
