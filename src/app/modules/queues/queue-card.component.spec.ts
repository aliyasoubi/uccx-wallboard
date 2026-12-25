import { ComponentFixture, TestBed } from '@angular/core/testing';
import { buildQueue, provideConfig, provideLimits, settingsOf } from '../../testing';
import { QueueCardComponent } from './queue-card.component';

const ALL_NINE_LABELS = [
  'In queue',
  'Current wait',
  'Inbound',
  'Handled',
  'Abandons',
  'Longest wait',
  'AVG Talk Time',
  'Ready',
  'SLA',
];

describe('QueueCardComponent', () => {
  let fixture: ComponentFixture<QueueCardComponent>;
  let component: QueueCardComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QueueCardComponent],
      providers: [provideConfig()],
    }).compileComponents();
    fixture = TestBed.createComponent(QueueCardComponent);
    component = fixture.componentInstance;
  });

  it('is headed by the name of its queue', () => {
    fixture.componentRef.setInput('queue', buildQueue({ name: 'Sales' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2').textContent.trim()).toBe('Sales');
  });

  it('shows only what a company chose, without an empty space for the rest', () => {
    fixture.componentRef.setInput('settings', settingsOf('queues', { fields: ['sla', 'inbound'] }));
    fixture.componentRef.setInput('queue', buildQueue());
    fixture.detectChanges();
    expect(component.stats().map((s) => s.label)).toEqual(['SLA', 'Inbound']);
    expect(fixture.nativeElement.querySelector('.headline')).toBeNull();
  });

  // Its name gives way, and the value never does.
  it('keeps the value whole beside a long name', () => {
    const host: HTMLElement = fixture.nativeElement;
    host.style.cssText = 'display: block; width: 260px; height: 600px';
    const long = 'Average time that an agent talks to a customer';
    const labels = { ...settingsOf('queues').labels, 'talk-time': long };
    fixture.componentRef.setInput('settings', settingsOf('queues', { labels }));
    fixture.componentRef.setInput('queue', buildQueue());
    fixture.detectChanges();

    const row = [...host.querySelectorAll('.stat')].find((r) => r.textContent!.includes(long))!;
    const value = row.querySelector('.stat-value')!;
    expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
    expect(value.getBoundingClientRect().right).toBeLessThanOrEqual(
      row.getBoundingClientRect().right + 0.5,
    );
  });

  it('includes all nine required parameters for a single queue', () => {
    fixture.componentRef.setInput('queue', buildQueue());
    fixture.detectChanges();
    expect(component.stats().map((s) => s.label)).toEqual(ALL_NINE_LABELS);
  });

  it('renders each stat straight from the single queue input, unaggregated', () => {
    fixture.componentRef.setInput(
      'queue',
      buildQueue({
        totalCalls: 210,
        handledCalls: 205,
        callsWaiting: 2,
        abandonedCalls: 5,
        agentStates: { total: 12, ready: 5, talking: 4, notReady: 3 },
      }),
    );
    fixture.detectChanges();
    const byLabel = Object.fromEntries(component.stats().map((s) => [s.label, s.value]));
    expect(byLabel['Inbound']).toBe('210');
    expect(byLabel['Handled']).toBe('205 (98%)');
    expect(byLabel['In queue']).toBe('2');
    expect(byLabel['Abandons']).toBe('5');
    expect(byLabel['Ready']).toBe('5');
  });

  it('formats Current wait and Longest wait durations straight from the queue', () => {
    fixture.componentRef.setInput(
      'queue',
      buildQueue({ currentWaitSeconds: 61, maxWaitSeconds: 133 }),
    );
    fixture.detectChanges();
    const byLabel = Object.fromEntries(component.stats().map((s) => [s.label, s.value]));
    expect(byLabel['Current wait']).toBe('1:01');
    expect(byLabel['Longest wait']).toBe('2:13');
  });

  // Regression guard for the "Max WD NaN:NaN" bug: the component used to
  // carry its own copy of the duration arithmetic without the shared pipe's
  // null/NaN guard, so any absent backend field rendered as "NaN:NaN" on the
  // wallboard. Durations now go through formatDuration, which
  // degrades to the placeholder instead.
  it('renders the placeholder, never NaN:NaN, when a duration is missing from the payload', () => {
    fixture.componentRef.setInput(
      'queue',
      // Casts model a backend payload that omits these fields entirely — the
      // exact shape that produced NaN:NaN before the shared guard was used.
      buildQueue({
        currentWaitSeconds: undefined as unknown as number,
        maxWaitSeconds: undefined as unknown as number,
        avgTalkSeconds: NaN,
      }),
    );
    fixture.detectChanges();
    const byLabel = Object.fromEntries(component.stats().map((s) => [s.label, s.value]));
    expect(byLabel['Current wait']).toBe('--:--');
    expect(byLabel['Longest wait']).toBe('--:--');
    expect(byLabel['AVG Talk Time']).toBe('--:--');
    expect(fixture.nativeElement.textContent).not.toContain('NaN');
  });

  it('shows a placeholder percentage instead of NaN% for a queue that has taken no calls', () => {
    fixture.componentRef.setInput('queue', buildQueue({ totalCalls: 0, handledCalls: 0 }));
    fixture.detectChanges();
    const byLabel = Object.fromEntries(component.stats().map((s) => [s.label, s.value]));
    expect(byLabel['Handled']).toBe('0 (--%)');
    expect(fixture.nativeElement.textContent).not.toContain('NaN');
  });

  it('flags Abandons/Current wait/SLA severity from the shared status-thresholds policy', () => {
    fixture.componentRef.setInput(
      'queue',
      buildQueue({
        totalCalls: 100,
        abandonedCalls: 20,
        currentWaitSeconds: 200,
        slaPercent: 10,
        handledCalls: 80,
      }),
    );
    fixture.detectChanges();
    const byLabel = Object.fromEntries(component.stats().map((s) => [s.label, s.severity]));
    expect(byLabel['Abandons']).toBe('critical');
    expect(byLabel['Current wait']).toBe('critical');
    expect(byLabel['SLA']).toBe('critical');
  });

  // Regression guard: `null <= critical` is true in JavaScript, so a queue with
  // no SLA reading showed its "--%" placeholder in critical red.
  it('does not flag a missing SLA as critical', () => {
    for (const bad of [null, undefined, NaN]) {
      fixture.componentRef.setInput('queue', buildQueue({ slaPercent: bad as unknown as number }));
      fixture.detectChanges();
      const sla = component.stats().find((s) => s.label === 'SLA');
      expect(sla?.value).toBe('--%');
      expect(sla?.severity).toBe('normal');
    }
  });

  it('flags In queue from the callsWaiting threshold', () => {
    const severityFor = (callsWaiting: number) => {
      fixture.componentRef.setInput('queue', buildQueue({ callsWaiting }));
      fixture.detectChanges();
      return component.stats().find((s) => s.label === 'In queue')?.severity;
    };
    expect(severityFor(2)).toBe('normal'); // default: warning 3, critical 6
    expect(severityFor(3)).toBe('warning');
    expect(severityFor(25)).toBe('critical');
  });

  it('marks a flagged value with a labelled icon, not with color alone', () => {
    fixture.componentRef.setInput('queue', buildQueue({ slaPercent: 10 }));
    fixture.detectChanges();
    const icons: HTMLElement[] = [...fixture.nativeElement.querySelectorAll('.stat-value i')];
    expect(icons.map((i) => i.getAttribute('aria-label'))).toEqual(['Critical']);
  });

  it('leads with the two values to act on, then lists the other seven in one column', () => {
    fixture.componentRef.setInput('queue', buildQueue());
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const labels = (selector: string) =>
      Array.from(host.querySelectorAll(`${selector} dt`)).map((dt) => dt.textContent!.trim());
    expect(labels('.headline')).toEqual(['In queue', 'Current wait']);
    expect([...labels('.headline'), ...labels('.stat-list')].sort()).toEqual(
      [...ALL_NINE_LABELS].sort(),
    );
    expect(getComputedStyle(host.querySelector('.stat-list')!).flexDirection).toBe('column');
  });

  it('draws a bar for the values that are a share of something, and none without data', () => {
    const bars = () =>
      Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.bar-fill')).map(
        (bar) => bar.style.transform,
      );
    fixture.componentRef.setInput(
      'queue',
      buildQueue({ totalCalls: 200, handledCalls: 150, slaPercent: 90 }),
    );
    fixture.detectChanges();
    expect(bars()).toEqual(['scaleX(0.75)', 'scaleX(0.9)']);

    fixture.componentRef.setInput(
      'queue',
      buildQueue({ totalCalls: 0, handledCalls: 0, slaPercent: null as unknown as number }),
    );
    fixture.detectChanges();
    expect(bars()).toEqual([]);
  });

  // Regression guard: with three queues side by side, "11875 (95%)" and
  // "1:10:10" ran off the edge of the card and were cut off.
  it('keeps long values inside a card as narrow as one of three queues', () => {
    const host: HTMLElement = fixture.nativeElement;
    host.style.cssText = 'display: block; width: 150px; height: 600px';
    fixture.componentRef.setInput(
      'queue',
      buildQueue({ totalCalls: 12500, handledCalls: 11875, currentWaitSeconds: 4210 }),
    );
    fixture.detectChanges();
    const list = host.querySelector('.stat-list')!.getBoundingClientRect();
    for (const value of Array.from(host.querySelectorAll('.stat-value, .lead-value'))) {
      const box = value.getBoundingClientRect();
      expect(box.right)
        .withContext(value.textContent!.trim())
        .toBeLessThanOrEqual(list.right + 0.5);
    }
  });

  // Regression guard: rows with a zero flex-basis collapsed to nothing in the
  // stacked layout below 1000px, where the card has no fixed height.
  it('keeps its rows readable when the card has no height to fill', () => {
    const host: HTMLElement = fixture.nativeElement;
    host.style.cssText = 'display: block; width: 700px; height: auto';
    fixture.componentRef.setInput('queue', buildQueue());
    fixture.detectChanges();
    for (const row of Array.from(host.querySelectorAll('.stat'))) {
      expect(row.clientHeight).toBeGreaterThanOrEqual(16);
    }
  });

  it('takes its limits from the config', () => {
    TestBed.resetTestingModule().configureTestingModule({
      providers: [provideLimits({ slaPercent: { warning: 99, critical: 97 } })],
    });
    const strict = TestBed.createComponent(QueueCardComponent);
    strict.componentRef.setInput('queue', buildQueue({ slaPercent: 96.1 }));
    strict.detectChanges();
    const sla = strict.componentInstance.stats().find((s) => s.field === 'sla');
    expect(sla?.severity).toBe('critical');
  });
});
