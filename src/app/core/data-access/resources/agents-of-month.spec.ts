import { buildAgent } from '../../../testing';
import { mapAgentsOfMonth, withNamesFrom } from './agents-of-month';

describe('mapAgentsOfMonth', () => {
  it('maps every winner and keeps their order', () => {
    const winners = mapAgentsOfMonth([
      { agentID: 'A2', name: 'Listed First', photoUrl: 'https://example.com/a.jpg' },
      { agentID: 'A1', name: 'John Smith', photoUrl: '' },
    ]);
    expect(winners).toEqual([
      { agentId: 'A2', name: 'Listed First', photoUrl: 'https://example.com/a.jpg' },
      { agentId: 'A1', name: 'John Smith', photoUrl: null },
    ]);
  });

  it('takes the older response too: one winner, not in a list, without a name', () => {
    expect(mapAgentsOfMonth({ agentID: 'A1', photoUrl: '' })).toEqual([
      { agentId: 'A1', name: null, photoUrl: null },
    ]);
  });

  it('takes a month without a winner', () => {
    expect(mapAgentsOfMonth([])).toEqual([]);
  });

  // It showed a winner without a name, ID or picture.
  it('fails for something that is no winner', () => {
    expect(() => mapAgentsOfMonth({ message: 'Not found' } as never)).toThrowError(/"agentID"/);
  });
});

describe('withNamesFrom', () => {
  const agents = [buildAgent({ id: 'A1', name: 'John Smith' })];
  const nameOf = (agentId: string, name: string | null) =>
    withNamesFrom(agents, [{ agentId, name, photoUrl: null }])[0].name;

  it('fills in a missing name from the agent list, and nothing else', () => {
    expect(nameOf('A1', null)).toBe('John Smith');
    expect(nameOf('A1', 'Johnny')).toBe('Johnny');
    expect(nameOf('A9', null)).toBeNull();
  });
});
