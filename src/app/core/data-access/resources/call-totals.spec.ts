import { mapCallTotals } from './call-totals';

describe('mapCallTotals', () => {
  const dto = {
    inboundTotalCalls: 114795,
    inboundTotalTalkTime: 13833946,
    outboundTotalCalls: 0,
    outboundTotalTalkTime: 0,
  };

  it('maps every total, and takes 0 for what it is', () => {
    expect(mapCallTotals(dto)).toEqual({
      inboundCalls: 114795,
      inboundTalkSeconds: 13833946,
      outboundCalls: 0,
      outboundTalkSeconds: 0,
    });
  });

  it('fails when a total is not a number', () => {
    expect(() => mapCallTotals({ ...dto, inboundTotalCalls: '114795' as never })).toThrowError(
      /"inboundTotalCalls" has to be a number/,
    );
  });
});
