import { boardData, buildAgent, buildQueue } from '../../../testing';
import { AgentStatus } from '../../models';
import { BoardData } from '../../resources/resources';
import { SampleCallCenter } from './sample-call-center';

/** Numbers that look random and are the same every time. */
function random(seed = 7): () => number {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

const start: BoardData = {
  ...boardData,
  agents: Array.from({ length: 9 }, (_, i) => buildAgent({ id: `A${i}`, name: `Agent ${i}` })),
  queues: ['Sales', 'Support', 'Billing'].map((name) => buildQueue({ name })),
};

describe('SampleCallCenter', () => {
  it('has numbers that agree with each other at any time', () => {
    const center = new SampleCallCenter(start, random());
    for (let minute = 0; minute < 60; minute++) {
      const { agents, agentStateSummary, callSummary, queues, serviceMetrics } = center.pass(60);
      const sum = (read: (queue: (typeof queues)[0]) => number) =>
        queues.reduce((total, queue) => total + read(queue), 0);
      const ready = agents.filter((agent) => agent.status === AgentStatus.Ready).length;

      expect(agentStateSummary.ready).toBe(ready);
      expect(callSummary.totalCalls).toBe(sum((queue) => queue.totalCalls));
      expect(callSummary.callsWaiting).toBe(sum((queue) => queue.callsWaiting));
      for (const queue of queues) {
        const wait = queue.currentWaitSeconds!;
        expect(queue.maxWaitSeconds).toBeGreaterThanOrEqual(wait);
        expect(wait > 0 || queue.callsWaiting <= 1).toBeTrue();
      }
      expect(serviceMetrics.slaPercent).toBeLessThanOrEqual(100);
    }
  });

  it('is busy: calls are answered and lost, agents talk and take breaks', () => {
    const center = new SampleCallCenter(start, random());
    const states = new Set<AgentStatus>();
    let waiting = 0;
    let end = center.pass(1);
    for (let i = 0; i < 1200; i++) {
      end = center.pass(3);
      for (const agent of end.agents) states.add(agent.status);
      waiting = Math.max(waiting, end.callSummary.callsWaiting);
    }
    expect(states.size).toBe(3);
    expect(waiting).toBeGreaterThan(3);
    expect(end.callSummary.handledCalls).toBeGreaterThan(3 * start.queues[0].handledCalls);
    expect(end.callSummary.abandonedCalls).toBeGreaterThan(3 * start.queues[0].abandonedCalls);
    expect(end.outboundCalls).toBeGreaterThan(start.outboundCalls);
  });

  it('gives new objects every time, so that the board notices a change', () => {
    const center = new SampleCallCenter(start, random());
    const before = center.pass(1);
    const copy = structuredClone(before);
    center.pass(600);
    expect(before).toEqual(copy);
  });
});
