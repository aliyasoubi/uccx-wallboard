import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReplaySubject } from 'rxjs';
import { AppConfigService } from '../../core/config/app-config.service';
import { Board, DEFAULT_BOARD } from '../../core/config/board';
import { DEFAULT_MODULE_SETTINGS } from '../../core/config/module-settings';
import { ConnectionState, DATA_SOURCE } from '../../core/data-access/data-source.token';
import { AgentStatus, DashboardSnapshot } from '../../core/models/domain';
import { DEFAULT_STATUS_THRESHOLDS } from '../../core/policies/status-thresholds.policy';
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
  agentsOfMonth: [{ agentId: 'A1', name: 'John Smith', photoUrl: null }],
  inboundStats: { direction: 'inbound', count: 5, topAgentCalls: 5, lowestAgentCalls: 5 },
  outboundStats: { direction: 'outbound', count: 1, topAgentCalls: 1, lowestAgentCalls: 1 },
  totalCallSummary: {
    inboundCalls: 100,
    inboundTalkSeconds: 7200,
    outboundCalls: 50,
    outboundTalkSeconds: 3600,
  },
  fetchedAt: '2026-07-21T08:00:00.000Z',
};

describe('DashboardComponent', () => {
  const config = signal({
    thresholds: DEFAULT_STATUS_THRESHOLDS,
    board: DEFAULT_BOARD,
    modules: DEFAULT_MODULE_SETTINGS,
  });
  let updates$: ReplaySubject<DashboardSnapshot>;
  let connectionState$: ReplaySubject<ConnectionState>;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(async () => {
    localStorage.clear();
    config.update((current) => ({
      ...current,
      board: DEFAULT_BOARD,
      modules: DEFAULT_MODULE_SETTINGS,
    }));
    updates$ = new ReplaySubject(1);
    connectionState$ = new ReplaySubject(1);
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideHttpClient(),
        { provide: AppConfigService, useValue: { config } },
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
  const show = (columns: Board['columns']) =>
    config.update((current) => ({ ...current, board: { columns } }));
  const headings = (within: ParentNode = fixture.nativeElement): string[] =>
    [...within.querySelectorAll('.panel h2')].map((h) => h.textContent!.trim());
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
    ['agentsOfMonth', ['Agent of the Month']],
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
    const queues = [...fixture.nativeElement.querySelectorAll('.panel')].find(
      (panel) => panel.querySelector('h2').textContent.trim() === 'Queues',
    );
    expect(queues.textContent).toContain('Loading…');
  });

  it('draws the default board', () => {
    poll();
    const columns = [...fixture.nativeElement.querySelectorAll('.column')];
    expect(columns.map((column) => headings(column))).toEqual([
      ['Calls Summary', 'Top Agents', 'SLA', 'CSAT', 'KPI Metrics'],
      ['Sales', 'Agent State', 'Agent of the Month'],
      ['Agent Summary'],
    ]);
  });

  it('draws only the configured modules, in their order, with the configured widths', () => {
    show([
      { width: 2, rows: [['queues', 'csat']] },
      { width: 1, rows: [['agent-state'], ['sla']] },
    ]);
    poll();
    expect(headings()).toEqual(['Sales', 'CSAT', 'Agent State', 'SLA']);
    const board = fixture.nativeElement.querySelector('.board');
    expect(board.style.getPropertyValue('--board-columns')).toBe('2fr 1fr');
  });

  it('draws the call totals, and only the KPIs a company chose', () => {
    show([{ width: 1, rows: [['call-totals'], ['kpi']] }]);
    config.update((current) => ({ ...current, modules: { kpi: { fields: ['aht'] } } }));
    poll();
    expect(headings()).toEqual(['Total Calls', 'KPI Metrics']);
    const labels = [...fixture.nativeElement.querySelectorAll('app-kpi-metrics .label')];
    expect(labels.map((label) => label.textContent.trim())).toEqual(['AHT']);

    poll({ totalCallSummary: null }, 3);
    expect(stalePanels()).toEqual(['Total Calls']);
  });

  it('gives spare height to the rows whose modules fill it', () => {
    show([{ width: 1, rows: [['kpi'], ['agent-state', 'sla']] }]);
    poll();
    const rows = [...fixture.nativeElement.querySelectorAll('.row')];
    expect(rows.map((row) => row.classList.contains('row--fill'))).toEqual([false, true]);
  });

  // Its data is not requested, so it never arrives. That is not an outage.
  it('does not report old data for a module the board leaves out', () => {
    show([{ width: 1, rows: [['sla']] }]);
    poll({ agentsOfMonth: null, queues: null, agents: null }, 4);
    expect(stalePanels()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('out of date');
  });
});
