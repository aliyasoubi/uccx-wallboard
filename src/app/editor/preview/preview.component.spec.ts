import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DATA_SOURCE } from '../../core/data-access/data-source.token';
import { boardData, buildAgent, buildQueue, provideConfig } from '../../testing';
import { PreviewComponent } from './preview.component';

describe('PreviewComponent', () => {
  let fixture: ComponentFixture<PreviewComponent>;
  let element: HTMLElement;
  let picked: string[];

  beforeEach(async () => {
    localStorage.clear();
    // Enough for lists, which have rows of their own inside a card.
    const names = Array.from({ length: 9 }, (_, i) => `Name ${i}`);
    const data = {
      ...boardData,
      queues: names.map((name) => buildQueue({ name })),
      agents: names.map((name) => buildAgent({ id: name, name })),
    };
    const updates$ = of({ data, fetchedAt: new Date() });
    TestBed.configureTestingModule({
      providers: [
        provideConfig(),
        { provide: DATA_SOURCE, useValue: { updates$, connectionState$: of('live') } },
      ],
    });
    fixture = TestBed.createComponent(PreviewComponent);
    element = fixture.nativeElement;
    element.style.setProperty('--preview-width', '48');
    picked = [];
    fixture.componentInstance.picked.subscribe((name) => picked.push(name));
    fixture.detectChanges();
    // The width that turns the queues into a table arrives just before the next paint.
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  /** Clicks what the mouse would reach in the middle of an element. */
  const click = (target: Element) => {
    target.scrollIntoView();
    const { x, y, width, height } = target.getBoundingClientRect();
    const [clientX, clientY] = [x + width / 2, y + height / 2];
    const reached = document.elementFromPoint(clientX, clientY)!;
    reached.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }));
    fixture.detectChanges();
  };

  it('picks the card that was clicked, on both sizes of screen', () => {
    const heading = (panel: Element) => panel.querySelector('h2')!.textContent!.trim();
    const cards = {
      ...{ 'Calls Summary': 'calls-summary', 'Top Agents': 'top-agents', SLA: 'sla' },
      ...{ CSAT: 'csat', 'KPI Metrics': 'kpi', Queues: 'queues', 'Agent State': 'agent-state' },
      ...{ 'Agent of the Month': 'agent-of-month', 'Agent Summary': 'agent-summary' },
    };
    for (const size of element.querySelectorAll('.sizes button')) {
      click(size);
      picked = [];
      const panels = [...element.querySelectorAll('.panel')];
      panels.forEach(click);
      const pairs = panels.map((panel, i) => [heading(panel), picked[i]]);
      expect(Object.fromEntries(pairs)).toEqual(cards);
    }
  });

  it('picks nothing next to the cards', () => {
    click(element.querySelector('app-header')!);
    expect(picked).toEqual([]);
  });

  it('says which cards have more in them than fits', () => {
    const hint = () => element.querySelector('.hint[role="status"]')!.textContent!.trim();
    const cards = () => hint().split(': ')[1]?.split(', ') ?? [];
    expect(cards()).not.toContain('SLA');

    const panel = [...element.querySelectorAll('.panel')].find(
      (found) => found.querySelector('h2')!.textContent!.trim() === 'SLA',
    )!;
    const tall = document.createElement('div');
    tall.style.cssText = 'flex: none; height: 200rem';
    panel.append(tall);
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
    expect(hint()).toContain('Too much for this screen');
    expect(cards()).toContain('SLA');
  });

  it('is a picture for the keyboard and for screen readers', () => {
    expect(element.querySelector('app-board')!.hasAttribute('inert')).toBeTrue();
  });
});
