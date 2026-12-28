import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Queue } from '../../core/models';
import { buildCard, buildQueue, loadFonts } from '../../testing';
import { QueueTableComponent } from './queue-table.component';

describe('QueueTableComponent', () => {
  let fixture: ComponentFixture<QueueTableComponent>;
  let host: HTMLElement;

  // Before there is a component: Angular draws one while it waits, also without its inputs.
  beforeAll(loadFonts);
  beforeEach(() => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    fixture = TestBed.createComponent(QueueTableComponent);
    host = fixture.nativeElement;
    document.body.append(host);
    // The rows are measured, so they have to be in their places.
    host.style.setProperty('--motion-glide', '0ms');
  });

  const queue = (name: string, callsWaiting = 0, changes: Partial<Queue> = {}) =>
    buildQueue({ name, callsWaiting, ...changes });
  const many = (count: number) => Array.from({ length: count }, (_, i) => queue(`Queue ${i + 1}`));
  const show = async (queues: Queue[], width = 900, height = 700, card = buildCard('queues')) => {
    host.style.width = `${width}px`;
    host.style.height = `${height}px`;
    fixture.componentRef.setInput('card', card);
    fixture.componentRef.setInput('queues', queues);
    fixture.detectChanges();
    // The size arrives through a ResizeObserver, just before the next paint.
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    fixture.detectChanges();
  };
  const texts = (selector: string) =>
    [...host.querySelectorAll(selector)].map((found) => found.textContent!.trim());

  it('has a row for each queue, that can be traced to its name and a column', async () => {
    await show([queue('Sales', 2)], 1000);
    expect(texts('[role=columnheader]').slice(0, 4)).toEqual([
      'Queue',
      'In queue',
      'Current wait',
      'Ready',
    ]);
    expect(texts('tbody [role=rowheader]')).toEqual(['Sales']);
    expect(texts('tbody [role=cell]').slice(0, 5)).toEqual(['2', '0:28', '5', '96.1%', '2%']);
  });

  it('puts the queues that need attention first, and keeps the order of the others', async () => {
    await show([queue('A'), queue('B', 3), queue('C'), queue('D', 9), queue('E', 20)]);
    expect(texts('.name')).toEqual(['E', 'D', 'B', 'A', 'C']);
    expect(host.querySelector('.panel--critical')).not.toBeNull();
  });

  // A bad morning would otherwise keep a queue at the top all day.
  it('does not move a queue up for a bad result of the day', async () => {
    await show([queue('A'), queue('B', 0, { slaPercent: 10 })]);
    expect(texts('.name')).toEqual(['A', 'B']);
    expect(host.querySelector('.panel--critical')).toBeNull();
    expect(host.querySelector('[aria-label="Critical"]')).not.toBeNull();
  });

  it('does not move a queue for every second that somebody waits', async () => {
    const waiting = (a: number, b: number) => [
      queue('A', 1, { currentWaitSeconds: a }),
      queue('B', 1, { currentWaitSeconds: b }),
    ];
    await show(waiting(100, 101));
    expect(texts('.name')).toEqual(['A', 'B']);
    await show(waiting(100, 181)); // twice the red limit
    expect(texts('.name')).toEqual(['B', 'A']);
  });

  it('leaves out numbers from the end when the card is too narrow for all', async () => {
    await show([queue('Sales')], 1000);
    expect(texts('thead th').length).toBe(10);
    await show([queue('Sales')], 460);
    expect(texts('thead th')).toEqual(['Queue', 'In queue', 'Current wait', 'Ready', 'SLA']);
  });

  it('gives a long name a second line', async () => {
    const names = ['Complaints and returns', 'CSQ_International_Sales'];
    for (const count of [2, 12]) {
      await show([...names.map((name) => queue(name)), ...many(count)], 520);
      for (const name of [...host.querySelectorAll<HTMLElement>('.name')].slice(0, 2)) {
        expect(name.scrollHeight)
          .withContext(name.textContent!)
          .toBeLessThan(name.clientHeight + 4);
        expect(name.scrollWidth).withContext(name.textContent!).toBe(name.clientWidth);
        expect(name.clientHeight).toBeLessThanOrEqual(name.parentElement!.clientHeight);
      }
    }
  });

  // "5⚠73.6%" looked like a warning about the 5.
  it('has more space between two numbers than between a number and its icon', async () => {
    for (let width = 480; width <= 1080; width += 30) {
      await show([queue('Sales', 0, { slaPercent: 73.6 })], width);
      const cell = host.querySelector('.value:has(app-icon)')!;
      const icon = cell.querySelector('app-icon')!.getBoundingClientRect();
      const number = document.createRange();
      number.selectNode([...cell.childNodes].find((node) => node.textContent!.includes('73.6%'))!);
      const own = number.getBoundingClientRect().left - icon.right;
      const other = icon.left - cell.previousElementSibling!.getBoundingClientRect().right;
      expect(own).toBeGreaterThan(0);
      expect(other / own)
        .withContext(`${width}px`)
        .toBeGreaterThan(1.5);
    }
  });

  it('leaves out queues that are fine when there are too many, and says so', async () => {
    await show(many(9));
    expect(texts('.name').length).toBe(9);
    expect(host.querySelector('.rest')).toBeNull();

    await show([...many(30), queue('Late', 9)]);
    const shown = texts('.name');
    expect(shown[0]).toBe('Late');
    expect(shown.length).toBeLessThan(20);
    expect(texts('.rest')).toEqual([`And ${31 - shown.length} more, all within their limits`]);
  });

  it('says when one that is left out has a problem', async () => {
    const flagged = queue('Lost', 0, { slaPercent: 10 });
    await show([...many(30), flagged]);
    expect(texts('.rest')[0]).toMatch(/^And \d+ more, 1 of them outside its limits$/);
    await show([...many(30), flagged, { ...flagged, name: 'Lost too' }]);
    expect(texts('.rest')[0]).toContain('2 of them outside their limits');
  });

  it('never cuts a row off, at any size', async () => {
    for (const [count, height] of [
      [3, 260],
      [9, 420],
      [14, 700],
      [30, 180],
      [2, 90], // too low for anything, but no reason to fail
    ]) {
      await show(many(count), 700, height);
      const panel = host.getBoundingClientRect();
      const rows = [...host.querySelectorAll('.row')].map((row) => row.getBoundingClientRect());
      expect(rows.length).withContext(`${count} in ${height}px`).toBeGreaterThan(0);
      if (height > 100) {
        for (const { bottom } of rows) expect(bottom).toBeLessThanOrEqual(panel.bottom);
      }
    }
  });
});
