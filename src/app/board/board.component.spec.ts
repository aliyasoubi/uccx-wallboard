import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReplaySubject } from 'rxjs';
import { AppConfig, DEFAULT_CONFIG } from '../core/config/app-config';
import { Board } from '../core/config/board';
import { CardSettings, defaultSettings } from '../core/config/card-settings';
import { CardName } from '../core/config/modules';
import { ConnectionState, DATA_SOURCE } from '../core/data-access/data-source.token';
import { ResourceKey, Snapshot } from '../core/resources/resources';
import { boardData, buildAgent, buildQueue, provideConfig, testConfig } from '../testing';
import { BoardComponent } from './board.component';

describe('BoardComponent', () => {
  const config = testConfig();
  let updates$: ReplaySubject<Snapshot>;
  let connectionState$: ReplaySubject<ConnectionState>;
  let source: WritableSignal<string>;
  let fixture: ComponentFixture<BoardComponent>;

  beforeEach(() => {
    localStorage.clear();
    config.set(DEFAULT_CONFIG);
    updates$ = new ReplaySubject(1);
    connectionState$ = new ReplaySubject(1);
    source = signal('/a');
    TestBed.configureTestingModule({
      providers: [
        provideConfig(config),
        { provide: DATA_SOURCE, useValue: { updates$, connectionState$, source } },
      ],
    });
    fixture = TestBed.createComponent(BoardComponent);
  });

  afterEach(() => localStorage.clear());

  const poll = (changes: Snapshot['data'] = {}, times = 1) => {
    connectionState$.next('live');
    for (let i = 0; i < times; i++) {
      updates$.next({ data: { ...boardData, ...changes }, fetchedAt: new Date() });
    }
    fixture.detectChanges();
  };
  const configure = (changes: Partial<AppConfig>) =>
    config.update((current) => ({ ...current, ...changes }));
  const show = (columns: Board['columns']) => configure({ board: { columns } });
  const set = (name: CardName, changes: Partial<CardSettings>) =>
    configure({
      modules: { ...config().modules, [name]: { ...defaultSettings(name), ...changes } },
    });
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
  const cases: [ResourceKey, string[]][] = [
    ['callSummary', ['Calls Summary', 'KPI Metrics']],
    ['outboundCalls', ['Calls Summary']],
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
      expect(fixture.nativeElement.textContent).toContain('Partly out of date');
      expect(fixture.nativeElement.textContent).toContain('Old numbers: ');
    });
  }

  // The others were fine, so the board was green and "Live", whatever went on in the queues.
  it('does not call a board fine whose queues never loaded', () => {
    const text = () => fixture.nativeElement.textContent;
    poll({ queues: null });
    expect(text()).toContain('No numbers yet: Queues');
    expect(text()).toContain('Some numbers missing');
    expect(text()).not.toContain('Nothing needs attention');
    expect(fixture.nativeElement.querySelector('app-header .state app-icon')).toBeNull();

    poll({ queues: null }, 2);
    expect(text()).toContain('No numbers yet: Queues');
    expect(fixture.nativeElement.querySelector('app-header .ti-alert-triangle')).not.toBeNull();

    poll();
    expect(text()).toContain('Nothing needs attention right now');
    expect(text()).not.toContain('Some numbers missing');
  });

  // The best agent of the day only ever goes up, so the one of another team would stay.
  it('shows nothing of the old numbers when they come from somewhere else', () => {
    const team = (name: string, inboundCalls: number) => ({
      agents: [buildAgent({ id: name, name, inboundCalls, outboundCalls: inboundCalls })],
      agentsOfMonth: [],
    });
    const topAgents = () =>
      fixture.nativeElement.querySelector('app-top-agents').textContent as string;
    poll(team('Sarah', 40));
    expect(topAgents()).toContain('Sarah');

    source.set('/b');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Sarah');
    poll(team('John', 3));
    expect(topAgents()).toContain('John');
    expect(topAgents()).not.toContain('Sarah');
  });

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

  it('has the title of the company', () => {
    configure({ title: 'Our Wallboard' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Our Wallboard');
  });

  it('has the logo and the color of the company', () => {
    const board: HTMLElement = fixture.nativeElement;
    const colorOf = (token: string) => {
      const probe = document.createElement('i');
      probe.style.color = `var(${token})`;
      board.append(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    };
    const show = () => {
      fixture.detectChanges();
      return {
        accent: colorOf('--color-status-accent'),
        logo: board.querySelector('.logo')!.getAttribute('src'),
      };
    };
    const blue = 'rgb(91, 141, 239)';
    expect(show()).toEqual({ accent: blue, logo: DEFAULT_CONFIG.brand.logo });

    const logo = 'data:image/png;base64,AAAA';
    configure({ brand: { theme: 'nord', logo, color: '#a78bfa', faces: 'animals' } });
    const violet = 'rgb(167, 139, 250)';
    expect(show()).toEqual({ accent: violet, logo });
    expect(board.dataset['theme']).toBe('nord');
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
    const board = fixture.nativeElement.querySelector('.columns');
    expect(board.style.getPropertyValue('--column-widths')).toBe('2fr 1fr');
  });

  it('draws a module with the title and the fields that a company chose', () => {
    show([{ width: 1, rows: [['call-totals'], ['kpi']] }]);
    set('kpi', { title: 'Speed', fields: ['aht'] });
    poll();
    expect(headings()).toEqual(['Total Calls', 'Speed']);
    const labels = [
      ...fixture.nativeElement.querySelectorAll('app-numbers')[1].querySelectorAll('.label'),
    ];
    expect(labels.map((label) => label.textContent.trim())).toEqual(['AHT']);

    poll({ callTotals: null }, 3);
    expect(stalePanels()).toEqual(['Total Calls']);
  });

  it('gives spare height to the rows whose modules fill it', () => {
    show([{ width: 1, rows: [['kpi'], ['agent-state', 'sla']] }]);
    poll();
    const rows = [...fixture.nativeElement.querySelectorAll('.row')];
    expect(rows.map((row) => row.classList.contains('row--fill'))).toEqual([false, true]);
  });

  // The second of two equal tables once got five lines and the first one a single line,
  // because it came later. In the preview that looked different from the wall.
  it('shares that height evenly, whatever is in the rows and whenever they came', async () => {
    const queues = Array.from({ length: 9 }, (_, i) => buildQueue({ name: `Queue ${i}` }));
    const heights = async (...rows: CardName[][]) => {
      show([{ width: 1, rows: [['kpi'], ...rows] }]);
      poll({ queues });
      // The size arrives through a ResizeObserver, just before the next paint.
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      fixture.detectChanges();
      const filling = fixture.nativeElement.querySelectorAll('.row--fill');
      return [...filling].map((row) => row.getBoundingClientRect().height);
    };
    set('queues', { choices: { view: 'table' } });
    const [whole] = await heights(['queues']);
    const [first, second] = await heights(['queues'], ['agent-summary']);
    expect(first).toBeCloseTo(second, 0);
    expect(first).toBeGreaterThan(whole / 3);
  });

  // Its data is not requested, so it never arrives. That is not an outage.
  it('does not report old data for a module the board leaves out', () => {
    show([{ width: 1, rows: [['sla']] }]);
    poll({ agentsOfMonth: null, queues: null, agents: null }, 4);
    expect(stalePanels()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('out of date');
  });

  it('draws a second card of the same module, with settings and limits of its own', () => {
    show([{ width: 1, rows: [['queues'], ['queues:vip']] }]);
    const limits = { callsWaiting: { warning: 1, critical: 2 } };
    set('queues:vip', { title: 'VIP', only: ['VIP'], limits, fields: ['in-queue'] });
    poll({ queues: ['Sales', 'VIP'].map((name) => buildQueue({ name, callsWaiting: 2 })) });
    expect(headings()).toEqual(['Sales', 'VIP', 'VIP']);
    const cards = [...fixture.nativeElement.querySelectorAll('app-queue-card')];
    const alerts = cards.map((card) => card.querySelectorAll('[aria-label="Critical"]').length);
    expect(alerts).toEqual([0, 0, 1]);
  });

  it('says at the top what needs attention, unless a company switches that off', () => {
    poll({ queues: [buildQueue({ name: 'Sales', callsWaiting: 9 })] });
    const band = () => fixture.nativeElement.querySelector('app-attention');
    expect(band().textContent).toContain('Sales');
    configure({ attention: false });
    fixture.detectChanges();
    expect(band()).toBeNull();
  });

  it('shows the trend of a gauge', () => {
    show([{ width: 1, rows: [['sla']] }]);
    connectionState$.next('live');
    const start = Date.now();
    for (let minute = 0; minute < 6; minute++) {
      const serviceMetrics = { ...boardData.serviceMetrics, slaPercent: 80 + minute };
      updates$.next({ data: { serviceMetrics }, fetchedAt: new Date(start + 60_000 * minute) });
    }
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.change').textContent.trim()).toBe('+5.0 in 5 min');
  });
});
