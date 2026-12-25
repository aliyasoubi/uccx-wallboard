import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AgentStatus } from '../../../core/models';
import { AvatarComponent, initialsOf } from './avatar.component';

describe('initialsOf', () => {
  it('takes the first and last initial', () => {
    expect(initialsOf('John Smith')).toBe('JS');
    expect(initialsOf('Mary Jane Watson')).toBe('MW');
  });

  it('copes with single, padded and missing names', () => {
    expect(initialsOf('Cher')).toBe('C');
    expect(initialsOf('  john   smith ')).toBe('JS');
    for (const blank of ['', '   ', null, undefined]) expect(initialsOf(blank)).toBe('?');
  });
});

describe('AvatarComponent', () => {
  let fixture: ComponentFixture<AvatarComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(AvatarComponent);
    element = fixture.nativeElement;
    show({ personId: 'A1', name: 'Emily Davis' });
  });

  const show = (inputs: Record<string, unknown>) => {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };
  const drawing = () =>
    [...element.querySelectorAll('.plane')].map((plane) => plane.getAttribute('d')).join();
  const colorOf = (selector: string) => getComputedStyle(element.querySelector(selector)!).fill;
  // What is on its way out stays for the length of its animation.
  const wears = (selector: string) =>
    element.querySelector(`.layer:not(.take-off) ${selector}`) !== null;

  it('shows the animal of the person, whatever their name', () => {
    const before = drawing();
    expect(before.length).toBeGreaterThan(100);
    show({ name: 'Emily Miller' });
    expect(drawing()).toBe(before);
    show({ personId: 'A2' });
    expect(drawing()).not.toBe(before);
  });

  it('has the color of the state', () => {
    show({ status: AgentStatus.Ready });
    const ready = colorOf('.plane--3');
    show({ status: AgentStatus.Talking });
    expect(colorOf('.plane--3')).not.toBe(ready);
    expect(element.style.getPropertyValue('--tone')).toBe('var(--color-status-accent)');
  });

  // Color alone would tell nothing to someone who is color-blind.
  it('also tells the state without color, by the headset', () => {
    show({ status: AgentStatus.Ready });
    expect([wears('.band'), wears('.microphone')]).toEqual([true, false]);
    show({ status: AgentStatus.Talking });
    expect([wears('.band'), wears('.microphone')]).toEqual([true, true]);
    show({ status: AgentStatus.NotReady });
    expect([wears('.band'), wears('.microphone')]).toEqual([false, false]);
  });

  it('is white paper without a headset for a winner, who has no state here', () => {
    expect(element.classList).toContain('trophy');
    expect(wears('.band')).toBeFalse();
    expect(colorOf('.plane--1')).toBe('rgb(255, 255, 255)');
  });

  it('shows initials when a company prefers them', () => {
    show({ faces: 'initials' });
    expect(element.textContent!.trim()).toBe('ED');
    expect(element.querySelector('svg')).toBeNull();
  });

  it('shows a photo when there is one', () => {
    show({ photoUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' });
    expect(element.querySelector('img')).not.toBeNull();
    expect(element.querySelector('svg')).toBeNull();
  });

  // The next poll can bring another person, whose photo works.
  it('shows the animal when a photo fails, and tries the next photo', () => {
    show({ photoUrl: 'data:image/png;base64,broken' });
    element.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('svg')).not.toBeNull();
    show({ photoUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' });
    expect(element.querySelector('img')).not.toBeNull();
  });

  it('is hidden from assistive technology, since the name is always beside it', () => {
    expect(element.getAttribute('aria-hidden')).toBe('true');
  });
});
