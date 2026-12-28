import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideConfig, testConfig } from '../../testing';
import { DEFAULT_CONFIG } from '../config/app-config';
import { DEFAULT_BOARD } from '../config/board';
import { ModuleName } from '../config/modules';
import { ResourceKey, RESOURCES, Snapshot } from '../resources/resources';
import { BffClientService } from './bff-client.service';

function agentDto(id: string, inboundTotal: number, outboundTotal: number) {
  return {
    id,
    name: `Agent ${id}`,
    state: { state: 'Ready', duration: 0, reason: '' },
    stateStats: {
      logonDuration: 0,
      totalReadyDuration: 0,
      maxReadyDuration: 0,
      avgReadyDuration: 0,
      totalNotReadyDuration: 0,
      maxNotReadyDuration: 0,
      avgNotReadyDuration: 0,
    },
    inboundCallStats: {
      totalTalkDuration: 0,
      avgTalkDuration: 0,
      maxTalkDuration: 0,
      totalHoldDuration: 0,
      avgHoldDuration: 0,
      maxHoldDuration: 0,
      totalWorkDuration: 0,
      avgWorkDuration: 0,
      maxWorkDuration: 0,
      totalCalls: inboundTotal,
      handledCalls: 0,
      abandonedCalls: 0,
    },
    outboundCallStats: {
      totalTalkDuration: 0,
      avgTalkDuration: 0,
      maxTalkDuration: 0,
      totalCalls: outboundTotal,
    },
  };
}

const AGENTS_DTO = [agentDto('A1', 20, 6), agentDto('A2', 26, 8)];
const INBOUND_DTO = {
  totalTalkDuration: 800,
  avgTalkDuration: 33,
  maxTalkDuration: 230,
  avgWaitDuration: 50,
  maxWaitDuration: 77,
  avgHandleDuration: 61,
  totalCalls: 47,
  handledCalls: 11,
  abandonedCalls: 31,
  waitingCalls: 5,
};
const OUTBOUND_DTO = {
  totalTalkDuration: 3000,
  avgTalkDuration: 111,
  maxTalkDuration: 400,
  totalCalls: 80,
};
const SERVICE_METRICS_DTO = { sla: 94.6, csat: 4.6, fcr: 79.8 };
const AGENT_STATE_COUNTS_DTO = { total: 9, ready: 4, talking: 1, notReady: 4 };
const QUEUES_DTO = [
  {
    name: 'Sales',
    callStats: {
      totalTalkDuration: 500,
      avgTalkDuration: 200,
      maxTalkDuration: 300,
      avgWaitDuration: 10,
      maxWaitDuration: 61,
      avgHandleDuration: 15,
      totalCalls: 100,
      handledCalls: 70,
      abandonedCalls: 25,
      waitingCalls: 5,
    },
    agentStateCounts: { total: 12, ready: 5, talking: 4, notReady: 3 },
    serviceMetrics: { sla: 96.1, csat: 4.7, fcr: 81.2 },
    timings: { currentWaitDuration: 28 },
  },
];
const AGENTS_OF_MONTH_DTO = [
  { agentID: 'A1', name: 'Best Agent', photoUrl: '' },
  { agentID: 'A9', name: 'Off Shift', photoUrl: '' },
];
const TOTALS_DTO = {
  inboundTotalCalls: 114795,
  inboundTotalTalkTime: 13833946,
  outboundTotalCalls: 69866,
  outboundTotalTalkTime: 5045989,
};

const RESPONSES: Record<ResourceKey, unknown> = {
  agents: AGENTS_DTO,
  callSummary: INBOUND_DTO,
  outboundCalls: OUTBOUND_DTO,
  callTotals: TOTALS_DTO,
  serviceMetrics: SERVICE_METRICS_DTO,
  agentStateSummary: AGENT_STATE_COUNTS_DTO,
  queues: QUEUES_DTO,
  agentsOfMonth: AGENTS_OF_MONTH_DTO,
};

describe('BffClientService', () => {
  const config = testConfig();
  let httpMock: HttpTestingController;
  let snapshot: Snapshot | undefined;

  beforeEach(() => {
    config.set({ ...DEFAULT_CONFIG, board: DEFAULT_BOARD });
    snapshot = undefined;
    spyOn(console, 'error');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideConfig(config)],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  // Fails if a request was made that the test didn't answer.
  afterEach(() => httpMock.verify());

  const fetch = () =>
    TestBed.inject(BffClientService)
      .fetchSnapshot()
      .subscribe((value) => (snapshot = value));
  const show = (...modules: ModuleName[]) =>
    config.update((current) => ({
      ...current,
      board: { columns: [{ width: 1, rows: [modules] }] },
    }));
  const request = (key: ResourceKey) =>
    httpMock.expectOne(DEFAULT_CONFIG.apiBaseUrl + RESOURCES[key].path);
  const answer = (key: ResourceKey, response = RESPONSES[key]) =>
    request(key).flush(response as object);
  const refuse = (key: ResourceKey) =>
    request(key).flush('boom', { status: 500, statusText: 'Server Error' });

  const ON_DEFAULT_BOARD: ResourceKey[] = [
    'agents',
    'callSummary',
    'outboundCalls',
    'serviceMetrics',
    'agentStateSummary',
    'queues',
    'agentsOfMonth',
  ];

  it('loads everything that the default board shows', () => {
    const before = Date.now();
    fetch();
    for (const key of ON_DEFAULT_BOARD) answer(key);

    expect(Object.keys(snapshot!.data).sort()).toEqual([...ON_DEFAULT_BOARD].sort());
    expect(Object.values(snapshot!.data)).not.toContain(null);
    expect(snapshot!.data.serviceMetrics?.slaPercent).toBe(94.6);
    expect(snapshot!.data.agents?.map((agent) => agent.id)).toEqual(['A1', 'A2']);
    expect(snapshot!.data.agentsOfMonth?.[0].name).toBe('Best Agent');
    expect(snapshot!.fetchedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  // The agents in the list made 14 of these 80 calls. The rest have logged out.
  it("takes the backend's own number of outbound calls", () => {
    show('calls-summary');
    fetch();
    answer('callSummary');
    answer('outboundCalls');
    expect(snapshot!.data.outboundCalls).toBe(80);
  });

  it('requests only the data that the modules on the board show', () => {
    show('sla', 'csat', 'call-totals');
    fetch();
    answer('serviceMetrics');
    answer('callTotals');
    expect(Object.keys(snapshot!.data).sort()).toEqual(['callTotals', 'serviceMetrics']);
  });

  it('requests the agent list for the names of the agents of the month', () => {
    show('agent-of-month');
    fetch();
    answer('agents');
    answer('agentsOfMonth');
    expect(snapshot!.data.agents?.length).toBe(2);
  });

  it('loses only the data whose request failed', () => {
    fetch();
    for (const key of ON_DEFAULT_BOARD) {
      if (key === 'queues' || key === 'agents') refuse(key);
      else answer(key);
    }
    const missing = Object.entries(snapshot!.data).filter(([, value]) => value === null);
    expect(missing.map(([key]) => key).sort()).toEqual(['agents', 'queues']);
  });

  it('counts a response of the wrong shape as failed, without losing the others', () => {
    show('sla', 'queues');
    fetch();
    answer('serviceMetrics');
    answer('queues', { message: 'not a list' });
    expect(snapshot!.data).toEqual({
      serviceMetrics: { slaPercent: 94.6, csatScore: 4.6, fcrPercent: 79.8 },
      queues: null,
    });
  });

  // PollingDataSource says "Connection lost" because of it.
  it('has nothing at all when no request succeeded', () => {
    fetch();
    for (const key of ON_DEFAULT_BOARD) refuse(key);
    expect(Object.keys(snapshot!.data).sort()).toEqual([...ON_DEFAULT_BOARD].sort());
    expect(Object.values(snapshot!.data).every((value) => value === null)).toBeTrue();
  });

  it('asks where the settings say, and waits as long as they say', () => {
    const paths = { ...DEFAULT_CONFIG.paths, serviceMetrics: '/kpis?team=1' };
    config.set({ ...DEFAULT_CONFIG, apiBaseUrl: '/api/', paths, requestTimeoutMs: 2000 });
    show('sla');
    jasmine.clock().install();
    try {
      fetch();
      const asked = httpMock.expectOne('/api/kpis?team=1');
      jasmine.clock().tick(1999);
      expect(asked.cancelled).toBeFalse();
      jasmine.clock().tick(1);
      expect(asked.cancelled).toBeTrue();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  // Every request once shared one time limit, so one that hung took the answers of all the
  // others with it, on every poll.
  it('loses only the data whose request hangs', () => {
    jasmine.clock().install();
    try {
      fetch();
      for (const key of ON_DEFAULT_BOARD) if (key !== 'agentsOfMonth') answer(key);
      const hanging = request('agentsOfMonth');
      jasmine.clock().tick(DEFAULT_CONFIG.requestTimeoutMs - 1);
      expect(snapshot).toBeUndefined();
      jasmine.clock().tick(1);

      expect(hanging.cancelled).toBeTrue();
      const missing = Object.entries(snapshot!.data).filter(([, value]) => value === null);
      expect(missing.map(([key]) => key)).toEqual(['agentsOfMonth']);
    } finally {
      jasmine.clock().uninstall();
    }
  });
});
