import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOADING_STATUS } from '../../core/policies/freshness.policy';
import { buildCard, buildQueue } from '../../testing';
import { QueuesComponent } from './queues.component';

describe('QueuesComponent', () => {
  let fixture: ComponentFixture<QueuesComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(QueuesComponent);
    host = fixture.nativeElement;
    document.body.append(host);
  });

  const show = async (count: number, width = 700, card = buildCard('queues'), height = 600) => {
    // The board gives it both. With the height of its own content, a table would stay one.
    host.style.cssText = `display: block; width: ${width}px; height: ${height}px`;
    const queues = Array.from({ length: count }, (_, i) => buildQueue({ name: `Queue ${i}` }));
    fixture.componentRef.setInput('card', card);
    fixture.componentRef.setInput('queues', queues);
    fixture.detectChanges();
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    fixture.detectChanges();
    return {
      cards: host.querySelectorAll('app-queue-card').length,
      tables: host.querySelectorAll('app-queue-table').length,
    };
  };

  it('gives each queue a card while there is room, and otherwise all of them a table', async () => {
    expect(await show(1)).toEqual({ cards: 1, tables: 0 });
    expect(await show(3)).toEqual({ cards: 3, tables: 0 });
    expect(await show(5)).toEqual({ cards: 0, tables: 1 });
    expect(await show(3)).toEqual({ cards: 3, tables: 0 });
    expect(await show(3, 400)).toEqual({ cards: 0, tables: 1 });
  });

  // The lines of a card were printed over each other on a small screen.
  it('is a table as well when the cards would be too low for their lines', async () => {
    const card = buildCard('queues');
    expect(await show(3, 700, card, 250)).toEqual({ cards: 0, tables: 1 });
    expect(await show(3, 700, card, 600)).toEqual({ cards: 3, tables: 0 });
  });

  it('keeps the cards when there are no lines in them but the large numbers', async () => {
    const card = buildCard('queues', { settings: { fields: ['in-queue'] } });
    expect(await show(2, 700, card, 250)).toEqual({ cards: 2, tables: 0 });
  });

  it('does what a company chose instead', async () => {
    const view = (choice: string) =>
      buildCard('queues', { settings: { choices: { view: choice } } });
    expect(await show(1, 700, view('table'))).toEqual({ cards: 0, tables: 1 });
    expect(await show(6, 700, view('cards'))).toEqual({ cards: 6, tables: 0 });
  });

  it('is a single card without queues, that knows if there are none or if they load', async () => {
    await show(0);
    expect(host.querySelectorAll('.panel').length).toBe(1);
    expect(host.textContent).toContain('No queues');
    await show(0, 700, buildCard('queues', { status: LOADING_STATUS }));
    expect(host.textContent).toContain('Loading…');
  });
});
