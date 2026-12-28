import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Attention, findAttention, Flag } from '../../core/cards/attention';
import { Card } from '../../core/cards/card';
import { LOADING_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
import { boardData, buildCard, buildQueue } from '../../testing';
import { AttentionComponent } from './attention.component';

const NOTHING: Attention = { now: [], today: [] };

/** Queues in which that many callers wait: 3 is amber, 6 is red. */
function waiting(...callers: number[]): Flag[] {
  const queues = callers.map((callsWaiting, i) => buildQueue({ name: `Queue ${i}`, callsWaiting }));
  return findAttention([buildCard('queues')], { queues }).now;
}

describe('AttentionComponent', () => {
  let fixture: ComponentFixture<AttentionComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(AttentionComponent);
    element = fixture.nativeElement;
    show({ attention: NOTHING, connection: 'live', lastUpdated: new Date() });
  });

  const show = (inputs: Record<string, unknown>) => {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };
  const texts = (selector: string) =>
    [...element.querySelectorAll(selector)].map((found) =>
      found.textContent!.replace(/\s+/g, ' ').trim(),
    );
  const light = () => element.querySelector('.light--on')?.className ?? 'no light';
  const old = (...titles: string[]): Card[] =>
    titles.map((title) => buildCard('sla', { settings: { title } }));
  const without = (title: string, status: ResourceStatus) =>
    buildCard('queues', { settings: { title }, status });
  const FAILED: ResourceStatus = { freshness: 'stale', lastUpdated: null, missing: 'failed' };

  it('says so when nothing is wrong', () => {
    expect(texts('.now')).toEqual(['Nothing needs attention right now']);
    expect(light()).toContain('calm');
  });

  it('lists what needs attention with an icon and a color, and lights up for the worst', () => {
    show({ attention: { now: waiting(7, 3), today: [] } });
    expect(texts('.now app-flag')).toEqual(['7 Queue 0In queue', '3 Queue 1In queue']);
    const icons = [...element.querySelectorAll('.now app-flag app-icon')];
    expect(icons.map((icon) => icon.getAttribute('aria-label'))).toEqual(['Critical', 'Warning']);
    expect(light()).toContain('critical');
    show({ attention: { now: waiting(3), today: [] } });
    expect(light()).toContain('warning');
  });

  it('lists the results of the day without lighting up for them', () => {
    const serviceMetrics = { slaPercent: 10, csatScore: 1, fcrPercent: 1 };
    const cards = [buildCard('sla'), buildCard('csat'), buildCard('kpi')];
    const { today } = findAttention(cards, { ...boardData, serviceMetrics });
    show({ attention: { now: [], today } });
    expect(texts('.today app-flag').length).toBe(3);
    expect(texts('.now')).toEqual(['Nothing needs attention right now']);
    expect(light()).toContain('calm');

    // What is wrong now gets the room first.
    show({ attention: { now: waiting(3), today } });
    expect(texts('.today app-flag').length).toBe(2);
    expect(texts('.today .more')).toEqual(['+1']);
  });

  it('counts what it has no room for', async () => {
    document.body.append(element);
    const settle = async (width: number) => {
      element.style.cssText = `display: block; width: ${width}px`;
      // One line, as on a wall. The window of the tests is narrower than one.
      element.querySelector<HTMLElement>('.flags')!.style.height = '3.3rem';
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      fixture.detectChanges();
      TestBed.tick();
      fixture.detectChanges();
      const list = element.querySelector('.flags')!.getBoundingClientRect();
      const flags = [...element.querySelectorAll('app-flag')].map((f) => f.getBoundingClientRect());
      return flags.filter(({ top }) => top < list.bottom - 1).length;
    };
    show({ attention: { now: waiting(9, 9, 9, 9, 9, 9, 9, 9), today: [] } });
    const wide = await settle(3000);
    expect(wide).toBe(6);
    expect(texts('.now .more')).toEqual(['and 2 more']);

    const narrow = await settle(620);
    expect(narrow).toBeGreaterThan(0);
    expect(narrow).toBeLessThan(6);
    expect(texts('.now .more')).toEqual([`and ${8 - narrow} more`]);
  });

  it('names the cards with old numbers when nothing else is wrong', () => {
    show({ outdated: old('SLA') });
    expect(texts('.now')).toEqual(['Old numbers: SLA']);
    expect(light()).toContain('warning');
    show({ outdated: old('SLA', 'CSAT', 'Queues', 'Team') });
    expect(texts('.now')).toEqual(['Old numbers: SLA, CSAT and 2 more']);
    show({ attention: { now: waiting(3), today: [] } });
    expect(texts('.now app-flag').length).toBe(1);
    expect(texts('.message')).toEqual([]);
  });

  // A queue with 20 callers can hide behind a request that never worked.
  it('does not say that all is well while some numbers never arrived', () => {
    show({ missing: [without('Queues', LOADING_STATUS)] });
    expect(texts('.now')).toEqual(['No numbers yet: Queues']);
    expect(light()).toBe('no light'); // the first try can fail without anything being wrong

    show({ missing: [without('SLA', LOADING_STATUS), without('Queues', FAILED)] });
    expect(texts('.now')).toEqual(['No numbers yet: SLA, Queues']);
    expect(light()).toContain('warning');

    show({ attention: { now: waiting(9), today: [] } });
    expect(texts('.message')).toEqual([]);
    expect(light()).toContain('critical');
  });

  it('says that the connection is lost, and since when, instead of anything else', () => {
    const attention = { now: waiting(9), today: waiting(9) };
    show({ connection: 'error', attention, lastUpdated: null });
    expect(texts('.message')).toEqual(['Connection lost.']);
    show({ lastUpdated: new Date(2026, 6, 21, 14, 2) });
    expect(texts('.message')).toEqual(['Connection lost. These numbers are from 14:02.']);
    expect(texts('app-flag')).toEqual([]);
    expect(light()).toContain('critical');
  });

  // Also after a first try that failed.
  it('claims nothing before the first numbers arrive', () => {
    for (const connection of ['connecting', 'stale', 'live']) {
      show({ connection, lastUpdated: null });
      expect(texts('.now')).toEqual(['Connecting…']);
      expect(texts('[role="status"]')).toEqual(['']);
    }
  });

  // A number that changes every second would be read out every second.
  it('announces what is wrong, and not how it goes on', () => {
    const announcement = () => texts('[role="status"]')[0];
    expect(announcement()).toBe('Nothing needs attention right now');
    show({ attention: { now: waiting(3), today: [] } });
    expect(announcement()).toBe('Needs attention: Queue 0, In queue');
    show({ attention: { now: waiting(5), today: [] } });
    expect(announcement()).toBe('Needs attention: Queue 0, In queue');
    show({ attention: NOTHING, outdated: old('SLA') });
    expect(announcement()).toBe('Old numbers: SLA');
    show({ outdated: [], missing: [without('Queues', FAILED)] });
    expect(announcement()).toBe('No numbers yet: Queues');
    show({ connection: 'error' });
    expect(announcement()).toBe('Connection lost');
  });
});
