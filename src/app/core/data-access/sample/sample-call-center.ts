import { Agent, AgentStatus, Queue } from '../../models';
import { BoardData } from '../../resources/resources';

interface SampleAgent extends Agent {
  /** Seconds until this agent does something else. */
  secondsLeft: number;
}

interface SampleQueue extends Queue {
  /** How long each caller is waiting, the longest first. */
  waits: number[];
  /** Calls that were answered in time, for the SLA. */
  inTime: number;
}

const IN_TIME_SECONDS = 45;
const PATIENCE_SECONDS = 45;
/** Calls per second in each queue, on average, for each agent there is. */
const CALLS_PER_AGENT = 0.0056;
/** From quiet to busy and back, in seconds. */
const TIDE_SECONDS = 200;

// A call center that isn't there. Callers arrive, wait, get an answer or give up, and
// agents take breaks, so that everything on a board can be seen moving. It starts from
// the sample responses in assets/fixtures.
export class SampleCallCenter {
  private readonly agents: SampleAgent[];
  private readonly queues: SampleQueue[];
  private readonly rest: BoardData;
  private seconds = 0;

  constructor(
    start: BoardData,
    private readonly random: () => number = Math.random,
  ) {
    this.rest = structuredClone(start);
    this.agents = start.agents.map((agent) => ({ ...agent, secondsLeft: this.upTo(60) }));
    this.queues = start.queues.map((queue) => ({
      ...queue,
      waits: Array.from({ length: queue.callsWaiting }, () =>
        this.upTo(queue.currentWaitSeconds ?? 0),
      ),
      inTime: (queue.handledCalls * (queue.slaPercent ?? 0)) / 100,
    }));
  }

  /** Lets some time pass, and returns how things are then. */
  pass(seconds: number): BoardData {
    for (let i = 0; i < seconds; i++) this.passOne();
    return this.now();
  }

  private passOne(): void {
    const tide = 1 + 0.85 * Math.sin((2 * Math.PI * this.seconds++) / TIDE_SECONDS);
    const rate = (CALLS_PER_AGENT * this.agents.length * tide) / this.queues.length;

    for (const queue of this.queues) {
      queue.waits = queue.waits.map((wait) => wait + 1).sort((a, b) => b - a);
      if (queue.waits[0] > PATIENCE_SECONDS && this.chance(0.008)) {
        queue.waits.shift();
        queue.abandonedCalls++;
      }
      if (this.chance(rate)) {
        queue.waits.push(0);
        queue.totalCalls++;
      }
      queue.maxWaitSeconds = Math.max(queue.maxWaitSeconds ?? 0, queue.waits[0] ?? 0);
    }
    for (const agent of this.agents) {
      agent.statusDurationSeconds++;
      if (--agent.secondsLeft <= 0) this.decide(agent);
    }

    const { serviceMetrics } = this.rest;
    serviceMetrics.csatScore = this.drift(serviceMetrics.csatScore, 0.004, 4.1, 4.9);
    serviceMetrics.fcrPercent = this.drift(serviceMetrics.fcrPercent, 0.03, 74, 88);
  }

  private decide(agent: SampleAgent): void {
    if (agent.status !== AgentStatus.Ready) {
      // After a call, now and then a break.
      const reason = ['Break', 'Meeting', 'Lunch'][Math.floor(this.upTo(3))];
      if (agent.status === AgentStatus.Talking && this.chance(0.22)) {
        this.change(agent, AgentStatus.NotReady, 40 + this.upTo(140), reason);
      } else {
        this.change(agent, AgentStatus.Ready, 1 + this.upTo(3));
      }
      return;
    }

    const [queue] = [...this.queues].sort((a, b) => (b.waits[0] ?? -1) - (a.waits[0] ?? -1));
    const wait = queue?.waits.shift();
    if (wait !== undefined) {
      queue.handledCalls++;
      if (wait <= IN_TIME_SECONDS) queue.inTime++;
      agent.inboundCalls++;
      this.change(agent, AgentStatus.Talking, 45 + this.upTo(210));
    } else if (this.chance(0.03)) {
      agent.outboundCalls++;
      this.rest.outboundCalls++;
      this.rest.callTotals.outboundCalls++;
      this.change(agent, AgentStatus.Talking, 30 + this.upTo(90));
    } else {
      agent.secondsLeft = 1; // looks again in a second
    }
  }

  private change(agent: SampleAgent, status: AgentStatus, seconds: number, reason?: string): void {
    Object.assign(agent, { status, reason: reason ?? null, statusDurationSeconds: 0 });
    agent.secondsLeft = seconds;
    if (status === AgentStatus.Talking) this.rest.callTotals.inboundTalkSeconds += seconds;
  }

  private now(): BoardData {
    const count = (status: AgentStatus) => this.agents.filter((a) => a.status === status).length;
    const agentStateSummary = {
      total: this.agents.length,
      ready: count(AgentStatus.Ready),
      talking: count(AgentStatus.Talking),
      notReady: count(AgentStatus.NotReady),
    };
    const queues = this.queues.map(({ waits, inTime, ...queue }): Queue => ({
      ...queue,
      callsWaiting: waits.length,
      currentWaitSeconds: waits[0] ?? 0,
      slaPercent: (100 * inTime) / Math.max(1, queue.handledCalls),
      agentStates: agentStateSummary,
    }));
    const sum = (read: (queue: SampleQueue) => number) =>
      this.queues.reduce((total, queue) => total + read(queue), 0);
    const { callSummary, callTotals, serviceMetrics } = this.rest;
    const handledCalls = sum((queue) => queue.handledCalls);

    return {
      ...this.rest,
      agents: this.agents.map((agent): Agent => ({ ...agent })),
      queues,
      agentStateSummary,
      callTotals: { ...callTotals },
      callSummary: {
        ...callSummary,
        totalCalls: sum((queue) => queue.totalCalls),
        handledCalls,
        abandonedCalls: sum((queue) => queue.abandonedCalls),
        callsWaiting: sum((queue) => queue.waits.length),
      },
      serviceMetrics: {
        ...serviceMetrics,
        slaPercent: (100 * sum((queue) => queue.inTime)) / Math.max(1, handledCalls),
      },
    };
  }

  private upTo(limit: number): number {
    return this.random() * limit;
  }

  private chance(probability: number): boolean {
    return this.random() < probability;
  }

  private drift(value: number | null, step: number, low: number, high: number): number {
    return Math.min(high, Math.max(low, (value ?? high) + (this.random() - 0.5) * 2 * step));
  }
}
