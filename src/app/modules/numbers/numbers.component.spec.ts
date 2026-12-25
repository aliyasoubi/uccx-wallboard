import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BoardData } from '../../core/data-access/resources';
import { boardData, buildCard } from '../../testing';
import { NumbersComponent } from './numbers.component';

describe('NumbersComponent', () => {
  let fixture: ComponentFixture<NumbersComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(NumbersComponent);
    element = fixture.nativeElement;
  });

  const show = (card = buildCard('calls-summary'), data: Partial<BoardData> = boardData) => {
    fixture.componentRef.setInput('card', card);
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
  };
  const texts = (selector: string) =>
    [...element.querySelectorAll(selector)].map((found) => found.textContent!.trim());

  it('shows the numbers of its card, in the order and under the title of the card', () => {
    show();
    expect(texts('h2')).toEqual(['Calls Summary']);
    expect(texts('.label')).toEqual(['Incoming', 'Outbound', 'Answered', 'Abandoned']);
    expect(texts('.value')).toEqual(['500', '80', '483', '17']);
    expect(texts('.share')).toEqual(['97%', '3%']);

    show(buildCard('kpi', { settings: { title: 'Today', fields: ['calls-in-queue', 'awd'] } }));
    expect(texts('h2')).toEqual(['Today']);
    expect(texts('.label')).toEqual(['Calls in queue', 'AWD']);
  });

  it('shows dashes before the data arrives', () => {
    show(undefined, {});
    expect(texts('.value')).toEqual(['—', '—', '—', '—']);
  });

  // A small number beside large ones would look less important.
  it('gives all its numbers the size of the longest', () => {
    element.style.cssText = 'display: block; width: 360px';
    document.body.append(element);
    const callSummary = { ...boardData.callSummary, totalCalls: 1234567 };
    show(undefined, { ...boardData, callSummary });
    const sizes = [...element.querySelectorAll('.value')].map((value) =>
      Math.round(parseFloat(getComputedStyle(value).fontSize)),
    );
    expect(new Set(sizes).size).toBe(1);
    expect(sizes[0]).toBeLessThan(40);
  });

  it('lights up for callers who wait, and not for a bad result of the day', () => {
    const isLit = () => element.querySelector('.panel--critical') !== null;
    const callSummary = { ...boardData.callSummary, abandonedCalls: 400, callsWaiting: 40 };
    show(undefined, { ...boardData, callSummary });
    expect(element.querySelector('.alert-icon')).not.toBeNull();
    expect(isLit()).toBeFalse();
    show(buildCard('kpi', { settings: { fields: ['calls-in-queue'] } }), { callSummary });
    expect(isLit()).toBeTrue();
  });
});
