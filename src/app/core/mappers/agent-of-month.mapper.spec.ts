import { mapAgentsOfMonth } from './agent-of-month.mapper';
import { Agent, AgentStatus } from '../models/domain';

const roster: Agent[] = [
  {
    id: 'A1002',
    name: 'Sarah Johnson',
    status: AgentStatus.Ready,
    statusDurationSeconds: 0,
    reason: null,
    inboundCalls: 0,
    outboundCalls: 0,
  },
];

describe('agent-of-month.mapper', () => {
  it('maps every winner and keeps their order', () => {
    const winners = mapAgentsOfMonth(
      [
        { agentID: 'A2', name: 'Second Listed First', photoUrl: 'https://example.com/a.jpg' },
        { agentID: 'A1', name: 'John Smith', photoUrl: '' },
      ],
      [],
    );
    expect(winners).toEqual([
      { agentId: 'A2', name: 'Second Listed First', photoUrl: 'https://example.com/a.jpg' },
      { agentId: 'A1', name: 'John Smith', photoUrl: null },
    ]);
  });

  it('prefers the name in the response over the one in the roster', () => {
    const [winner] = mapAgentsOfMonth(
      [{ agentID: 'A1002', name: 'Sarah J.', photoUrl: '' }],
      roster,
    );
    expect(winner.name).toBe('Sarah J.');
  });

  it('takes a missing or empty name from the roster', () => {
    const winners = mapAgentsOfMonth(
      [
        { agentID: 'A1002', photoUrl: '' },
        { agentID: 'A1002', name: '', photoUrl: '' },
      ],
      roster,
    );
    expect(winners.map((w) => w.name)).toEqual(['Sarah Johnson', 'Sarah Johnson']);
  });

  it('resolves the name to null when neither has it', () => {
    expect(mapAgentsOfMonth([{ agentID: 'A9999', photoUrl: '' }], roster)[0].name).toBeNull();
  });
});
