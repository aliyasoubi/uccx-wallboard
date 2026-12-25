import { signal, WritableSignal } from '@angular/core';
import { AppConfig, DEFAULT_CONFIG } from '../core/config/app-config';
import { AppConfigService } from '../core/config/app-config.service';
import { Card, cardFor } from '../core/config/card';
import { CardSettings, defaultSettings } from '../core/config/card-settings';
import { CardName } from '../core/config/modules';
import { BoardData } from '../core/data-access/resources';
import { Agent, AgentStatus, CallSummary, Queue, ServiceMetrics } from '../core/models';
import { FRESH_STATUS, ResourceStatus } from '../core/policies/freshness.policy';

// Sample data and settings for specs.

/** For specs that measure text: a missing font would make every width a different one. */
export async function loadFonts(): Promise<void> {
  const fonts = ['600 1rem Board', '1rem tabler-icons'].map((font) => document.fonts.load(font));
  for (const faces of await Promise.all(fonts)) expect(faces.length).toBe(1);
}

export function testConfig(changes: Partial<AppConfig> = {}): WritableSignal<AppConfig> {
  return signal({ ...DEFAULT_CONFIG, ...changes });
}

export function provideConfig(config = testConfig()) {
  return { provide: AppConfigService, useValue: { config } };
}

/** A card as the board makes it, with the usual settings except for these. */
export function buildCard(
  name: CardName,
  {
    settings = {},
    status = FRESH_STATUS,
    ...config
  }: Partial<Pick<AppConfig, 'brand' | 'thresholds'>> & {
    settings?: Partial<CardSettings>;
    status?: ResourceStatus;
  } = {},
): Card {
  const modules = { [name]: { ...defaultSettings(name), ...settings } };
  return cardFor(name, { ...DEFAULT_CONFIG, ...config, modules }, () => status);
}

export const callSummary: CallSummary = {
  totalCalls: 500,
  handledCalls: 483,
  abandonedCalls: 17,
  avgWaitSeconds: 20,
  avgTalkSeconds: 100,
  callsWaiting: 1,
};

export const serviceMetrics: ServiceMetrics = { slaPercent: 94.6, csatScore: 4.6, fcrPercent: 85 };

export function buildAgent(changes: Partial<Agent> = {}): Agent {
  return {
    id: 'A1',
    name: 'John Smith',
    status: AgentStatus.Ready,
    statusDurationSeconds: 60,
    reason: null,
    inboundCalls: 5,
    outboundCalls: 1,
    ...changes,
  };
}

export function buildQueue(changes: Partial<Queue> = {}): Queue {
  return {
    name: 'Sales',
    totalCalls: 210,
    handledCalls: 205,
    abandonedCalls: 5,
    avgWaitSeconds: 32,
    callsWaiting: 2,
    agentStates: { total: 12, ready: 5, talking: 4, notReady: 3 },
    currentWaitSeconds: 28,
    maxWaitSeconds: 74,
    avgTalkSeconds: 292,
    slaPercent: 96.1,
    ...changes,
  };
}

export const boardData: BoardData = {
  agents: [buildAgent()],
  callSummary,
  outboundCalls: 80,
  callTotals: {
    inboundCalls: 114795,
    inboundTalkSeconds: 13833946,
    outboundCalls: 69866,
    outboundTalkSeconds: 5045989,
  },
  serviceMetrics,
  agentStateSummary: { total: 1, ready: 1, talking: 0, notReady: 0 },
  queues: [buildQueue()],
  agentsOfMonth: [{ agentId: 'A1', name: 'John Smith', photoUrl: null }],
};
