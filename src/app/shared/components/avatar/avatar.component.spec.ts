import { ComponentFixture, TestBed } from '@angular/core/testing';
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

// Photo loading and failure are covered through AgentOfMonthComponent's spec.
describe('AvatarComponent', () => {
  let fixture: ComponentFixture<AvatarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AvatarComponent] }).compileComponents();
    fixture = TestBed.createComponent(AvatarComponent);
  });

  it('shows initials in the given status colors when there is no photo', () => {
    fixture.componentRef.setInput('name', 'Emily Davis');
    fixture.componentRef.setInput('colorVar', 'var(--color-status-normal)');
    fixture.detectChanges();
    const initials: HTMLElement = fixture.nativeElement.querySelector('.initials');
    expect(initials.textContent?.trim()).toBe('ED');
    expect(initials.style.color).toBe('var(--color-status-normal)');
  });

  it('is hidden from assistive technology, since the name is always beside it', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.getAttribute('aria-hidden')).toBe('true');
  });
});
