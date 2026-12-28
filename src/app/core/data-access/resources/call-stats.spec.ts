import { InboundCallStatsDto, mapCallSummary, mapOutboundCalls } from './call-stats';

describe('mapCallSummary', () => {
  const dto: InboundCallStatsDto = {
    totalTalkDuration: 6200,
    maxTalkDuration: 950,
    avgTalkDuration: 312,
    maxWaitDuration: 180,
    avgWaitDuration: 48,
    avgHandleDuration: 355,
    abandonedCalls: 17,
    handledCalls: 483,
    totalCalls: 500,
    waitingCalls: 6,
  };

  it('maps every field to its domain counterpart', () => {
    const summary = mapCallSummary(dto);
    expect(summary).toEqual({
      totalCalls: 500,
      handledCalls: 483,
      abandonedCalls: 17,
      avgWaitSeconds: 48,
      avgTalkSeconds: 312,
      callsWaiting: 6,
    });
  });

  it('does not swap avgWaitDuration and avgTalkDuration (regression guard)', () => {
    const summary = mapCallSummary(dto);
    expect(summary.avgWaitSeconds).toBe(dto.avgWaitDuration);
    expect(summary.avgTalkSeconds).toBe(dto.avgTalkDuration);
  });

  it('has no averages before the first call of the day, and takes 0 for what it is', () => {
    const summary = mapCallSummary({
      ...dto,
      totalCalls: 0,
      avgWaitDuration: null as never,
      avgTalkDuration: null as never,
    });
    expect(summary.totalCalls).toBe(0);
    expect(summary.avgWaitSeconds).toBeNull();
    expect(summary.avgTalkSeconds).toBeNull();
  });

  // It counted as loaded, and put dashes in the place of the last good numbers.
  it('fails for a response without the numbers', () => {
    expect(() => mapCallSummary({} as never)).toThrowError(/"totalCalls" has to be a number/);
    expect(() => mapOutboundCalls({} as never)).toThrowError(/"totalCalls" has to be a number/);
  });
});
