import { mapAgentStateSummary } from './agent-state';

describe('mapAgentStateSummary', () => {
  it('takes every count, also when nobody is there', () => {
    const nobody = { total: 0, ready: 0, talking: 0, notReady: 0 };
    expect(mapAgentStateSummary(nobody)).toEqual(nobody);
  });

  it('fails without one of them', () => {
    expect(() => mapAgentStateSummary({ total: 9, ready: 4, talking: 1 } as never)).toThrowError(
      /"notReady" has to be a number/,
    );
  });
});
