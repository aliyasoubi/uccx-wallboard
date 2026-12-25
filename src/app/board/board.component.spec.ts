import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReplaySubject } from 'rxjs';
import { AppConfig, DEFAULT_CONFIG } from '../core/config/app-config';
import { Board } from '../core/config/board';
import { ConnectionState, DATA_SOURCE } from '../core/data-access/data-source.token';
import { ResourceKey, Snapshot } from '../core/data-access/resources';
import { boardData, provideConfig, settingsOf, testConfig } from '../testing';
import { BoardComponent } from './board.component';

describe('BoardComponent', () => {
  const config = testConfig();
  let updates$: ReplaySubject<Snapshot>;
  let connectionState$: ReplaySubject<ConnectionState>;
  let fixture: ComponentFixture<BoardComponent>;

  beforeEach(() => {
    localStorage.clear();
    config.set(DEFAULT_CONFIG);
    updates$ = new ReplaySubject(1);
    connectionState$ = new ReplaySubject(1);
    TestBed.configureTestingModule({
      providers: [
        provideConfig(config),
        { provide: DATA_SOURCE, useValue: { updates$, connectionState$ } },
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

  it('has the title of the company', () => {
    configure({ title: 'Our Wallboard' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Our Wallboard');
  });

  // Whatever the board's element is called: on a wall it is <app-root>, and there the
  // color once reached only half of the board.
  it('has the logo and the color of the company, also in what is made from the color', () => {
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
        inbound: colorOf('--color-direction-inbound'),
        logo: board.querySelector('.logo')!.getAttribute('src'),
      };
    };
    const blue = 'rgb(91, 141, 239)';
    expect(show()).toEqual({ accent: blue, inbound: blue, logo: DEFAULT_CONFIG.brand.logo });

    const logo = 'data:image/png;base64,AAAA';
    configure({ brand: { logo, color: '#a78bfa' } });
    const violet = 'rgb(167, 139, 250)';
    expect(show()).toEqual({ accent: violet, inbound: violet, logo });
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
    configure({
      modules: {
        ...DEFAULT_CONFIG.modules,
        kpi: settingsOf('kpi', { title: 'Speed', fields: ['aht'] }),
      },
    });
    poll();
    expect(headings()).toEqual(['Total Calls', 'Speed']);
    const labels = [...fixture.nativeElement.querySelectorAll('app-kpi .label')];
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

  // Its data is not requested, so it never arrives. That is not an outage.
  it('does not report old data for a module the board leaves out', () => {
    show([{ width: 1, rows: [['sla']] }]);
    poll({ agentsOfMonth: null, queues: null, agents: null }, 4);
    expect(stalePanels()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('out of date');
  });
});
