import { ComponentFixture, TestBed } from '@angular/core/testing';
import { defaultSettings } from '../../core/config/card-settings';
import { Queue } from '../../core/models';
import { buildCard, buildQueue } from '../../testing';
import { QueueCardComponent } from './queue-card.component';

describe('QueueCardComponent', () => {
  let fixture: ComponentFixture<QueueCardComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(QueueCardComponent);
    host = fixture.nativeElement;
  });

  const show = (changes: Partial<Queue> = {}, card = buildCard('queues')) => {
    fixture.componentRef.setInput('card', card);
    fixture.componentRef.setInput('queue', buildQueue(changes));
    fixture.detectChanges();
  };
  const all = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)];
  const texts = (selector: string) =>
    all(selector).map((found) => found.textContent!.replace(/\s+/g, ' ').trim());

  it('is headed by the name of its queue', () => {
    show({ name: 'Sales' });
    expect(texts('h2')).toEqual(['Sales']);
  });

  it('leads with the two numbers to act on, then lists the others in one column', () => {
    show();
    expect(texts('.headline .label')).toEqual(['In queue', 'Current wait']);
    expect(texts('.headline .value')).toEqual(['2', '0:28']);
    expect(texts('.detail')).toEqual([
      'Ready 5',
      'SLA 96.1%',
      'Abandons 5 2%',
      'Handled 205 98%',
      'Inbound 210',
      'Longest wait 1:14',
      'AVG Talk Time 4:52',
    ]);
    expect(getComputedStyle(host.querySelector('.details')!).flexDirection).toBe('column');
  });

  it('shows only what a company chose, without an empty space for the rest', () => {
    show({}, buildCard('queues', { settings: { fields: ['sla', 'inbound'] } }));
    expect(texts('.detail .label')).toEqual(['SLA', 'Inbound']);
    expect(host.querySelector('.headline')).toBeNull();
  });

  it('marks a flagged value with a labelled icon, not with color alone', () => {
    show({ slaPercent: 10 });
    const icons = all('.detail .value app-icon').map((icon) => icon.getAttribute('aria-label'));
    expect(icons).toEqual(['Critical']);
    expect(all('.detail .value')[1].style.color).toBe('var(--color-status-critical)');
  });

  it('draws a bar for the values that are a share of something, and none without data', () => {
    const bars = () => all('app-share-bar .fill').map((bar) => bar.style.transform);
    show({ totalCalls: 200, handledCalls: 150, abandonedCalls: 10, slaPercent: 90 });
    expect(bars()).toEqual(['scaleX(0.9)', 'scaleX(0.05)', 'scaleX(0.75)']);
    show({ totalCalls: 0, handledCalls: 0, slaPercent: NaN });
    expect(bars()).toEqual([]);
  });

  it('lights up for callers who wait, and not for a bad result of the day', () => {
    show({ slaPercent: 10 });
    expect(host.querySelector('.panel--critical')).toBeNull();
    show({ callsWaiting: 25 });
    expect(host.querySelector('.panel--critical')).not.toBeNull();
  });

  // Its name gives way, and the value never does.
  it('keeps the value whole beside a long name', () => {
    document.body.append(host);
    host.style.cssText = 'display: block; width: 260px; height: 600px';
    const long = 'Average time that an agent talks to a customer';
    const labels = { ...defaultSettings('queues').labels, 'talk-time': long };
    show({}, buildCard('queues', { settings: { labels } }));

    const row = all('.detail').at(-1)!;
    const value = row.querySelector('.value')!;
    expect(row.textContent).toContain(long);
    expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
    expect(value.getBoundingClientRect().right).toBeLessThanOrEqual(
      row.getBoundingClientRect().right + 0.5,
    );
  });

  // Regression guard: with three queues side by side, "11875 (95%)" and
  // "1:10:10" ran off the edge of the card and were cut off.
  it('keeps long values inside a card as narrow as one of three queues', () => {
    document.body.append(host);
    host.style.cssText = 'display: block; width: 176px; height: 600px';
    show({ totalCalls: 12500, handledCalls: 11875, currentWaitSeconds: 4210 });
    const list = host.querySelector('.details')!.getBoundingClientRect();
    for (const value of all('.value')) {
      expect(value.getBoundingClientRect().right)
        .withContext(value.textContent!.trim())
        .toBeLessThanOrEqual(list.right + 0.5);
    }
  });

  // Regression guard: rows with a zero flex-basis collapsed to nothing in the
  // stacked layout below 1000px, where the card has no fixed height.
  it('keeps its rows readable when the card has no height to fill', () => {
    document.body.append(host);
    host.style.cssText = 'display: block; width: 700px; height: auto';
    show();
    for (const row of all('.detail')) expect(row.clientHeight).toBeGreaterThanOrEqual(16);
  });
});
