/** Inbound calls today. */
export interface CallSummary {
  totalCalls: number;
  handledCalls: number;
  abandonedCalls: number;
  avgWaitSeconds: number;
  avgTalkSeconds: number;
  callsWaiting: number;
}

export interface CallTotals {
  inboundCalls: number;
  inboundTalkSeconds: number;
  outboundCalls: number;
  outboundTalkSeconds: number;
}
