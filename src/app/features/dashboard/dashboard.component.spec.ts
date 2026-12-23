import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReplaySubject } from 'rxjs';
import { ConnectionState, DATA_SOURCE } from '../../core/data-access/data-source.token';
import { AgentStatus, DashboardSnapshot } from '../../core/models/domain';
import { DashboardComponent } from './dashboard.component';

const snapshot: DashboardSnapshot = {
  callSummary: {
    totalCalls: 10,
    handledCalls: 8,
    abandonedCalls: 0,
    avgWaitSeconds: 20,
    avgTalkSeconds: 100,
    callsWaiting: 1,
  },
  serviceMetrics: { slaPercent: 90, csatScore: 4.5, fcrPercent: 80 },
  agentStateSummary: { total: 1, ready: 1, talking: 0, notReady: 0 },
  agents: [
    {
      id: 'A1',
      name: 'John Smith',
      status: AgentStatus.Ready,
      statusDurationSeconds: 60,
      reason: null,
      inboundCalls: 5,
      outboundCalls: 1,
    },
  ],
  queues: [
    {
      name: 'Sales',
      totalCalls: 5,
      handledCalls: 5,
      abandonedCalls: 0,
      avgWaitSeconds: 10,
      callsWaiting: 0,
      agentStates: { total: 1, ready: 1, talking: 0, notReady: 0 },
      slaPercent: 99,
      currentWaitSeconds: 0,
      maxWaitSeconds: 30,
      avgTalkSeconds: 90,
    },
  ],
  agentOfMonth: { agentId: 'A1', name: 'John Smith', photoUrl: null },
  inboundStats: { direction: 'inbound', count: 5, topAgentCalls: 5, lowestAgentCalls: 5 },
  outboundStats: { direction: 'outbound', count: 1, topAgentCalls: 1, lowestAgentCalls: 1 },
  fetchedAt: '2026-07-21T08:00:00.000Z',
};

describe('DashboardComponent stale data', () => {
  let updates$: ReplaySubject<DashboardSnapshot>;
  let connectionState$: ReplaySubject<ConnectionState>;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(async () => {
    localStorage.clear();
    updates$ = new ReplaySubject(1);
    connectionState$ = new ReplaySubject(1);
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideHttpClient(),
        { provide: DATA_SOURCE, useValue: { updates$, connectionState$ } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(DashboardComponent);
  });

  afterEach(() => localStorage.clear());

  const poll = (overrides: Partial<DashboardSnapshot> = {}, times = 1) => {
    connectionState$.next('live');
    for (let i = 0; i < times; i++) updates$.next({ ...snapshot, ...overrides });
    fixture.detectChanges();
  };
  const stalePanels = (): string[] =>
    [...fixture.nativeElement.querySelectorAll('.panel--stale h2')].map((h) =>
      h.textContent.trim(),
    );

  it('shows every panel as current while all endpoints respond', () => {
    poll();
    expect(fixture.nativeElement.querySelectorAll('.panel').length).toBe(9);
    expect(stalePanels()).toEqual([]);
  });

  // One case per endpoint, so a panel wired to the wrong resource fails here.
  const cases: [keyof DashboardSnapshot, string[]][] = [
    ['callSummary', ['Calls Summary', 'KPI Metrics']],
    ['outboundStats', ['Calls Summary']],
    ['serviceMetrics', ['SLA', 'CSAT', 'KPI Metrics']],
    ['agents', ['Top Agents', 'Agent Summary']],
    ['queues', ['Sales']],
    ['agentStateSummary', ['Agent State']],
    ['agentOfMonth', ['Agent of the Month']],
  ];
  for (const [resource, panels] of cases) {
    it(`marks exactly the panels fed by "${resource}" when that endpoint keeps failing`, () => {
      poll();
      poll({ [resource]: null }, 3);
      expect(stalePanels()).toEqual(panels);
      expect(fixture.nativeElement.textContent).toContain('some data is out of date');
    });
  }

  it('marks every panel during a full outage', () => {
    poll();
    connectionState$.next('error');
    fixture.detectChanges();
    expect(stalePanels().length).toBe(9);
  });

  it('shows a placeholder card instead of an empty column before queues load', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.band--queues').textContent).toContain('Loading…');
  });
});
