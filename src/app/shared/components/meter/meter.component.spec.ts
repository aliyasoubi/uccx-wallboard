import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MeterComponent } from './meter.component';

describe('MeterComponent', () => {
  let fixture: ComponentFixture<MeterComponent>;
  let component: MeterComponent;
  let el: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(MeterComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    show({ label: 'SLA', value: 94.6, displayValue: '94.6%', caption: 'On target' });
  });

  const show = (inputs: Record<string, unknown>) => {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };

  it('turns the arc in proportion to the value', () => {
    const turnFor = (value: number) => {
      show({ value });
      return component.sweepTransform();
    };
    expect([0, 50, 100].map(turnFor)).toEqual([
      'rotate(-180.00deg)',
      'rotate(-90.00deg)',
      'rotate(0.00deg)',
    ]);
  });

  it('shows no arc at zero and without a reading', () => {
    const sweep = () => getComputedStyle(el.querySelector('.sweep')!).visibility;
    expect(sweep()).toBe('visible');
    for (const value of [0, undefined]) {
      show({ value });
      expect(sweep()).toBe('hidden');
    }
  });

  it('clamps out-of-range and non-finite values', () => {
    const filledFor = (value: number) => {
      show({ value });
      return component.filled();
    };
    expect([250, -5, NaN].map(filledFor)).toEqual([100, 0, 0]);
  });

  it('marks its limits on the scale', () => {
    show({ max: 5, marks: [2.5, 5] });
    const marks = [...el.querySelectorAll('.mark')].map((mark) => mark.getAttribute('transform'));
    expect(marks).toEqual(['rotate(90.00 50 50)', 'rotate(180.00 50 50)']);
  });

  // A gradient is found by its id, so a second dial would get the color of the first.
  it('has a gradient of its own', () => {
    const other = TestBed.createComponent(MeterComponent);
    for (const [name, value] of Object.entries({ label: 'CSAT', value: 4, displayValue: '4.0' }))
      other.componentRef.setInput(name, value);
    other.detectChanges();
    const idIn = (root: HTMLElement) => root.querySelector('linearGradient')!.id;
    expect(idIn(other.nativeElement)).not.toBe(idIn(el));
    expect((el.querySelector('.value-arc') as SVGElement).style.stroke).toContain(idIn(el));
  });

  // Regression guard: as an HTML overlay the number outgrew a short dial and
  // covered it. Inside the SVG it can only scale together with the arc.
  it('keeps the value between the ends of the arc even in a very short box', () => {
    show({ displayValue: '100.0%' });
    el.style.cssText = 'display: flex; width: 300px; height: 60px';
    const value = el.querySelector('.number')!.getBoundingClientRect();
    const track = el.querySelector('.track')!.getBoundingClientRect();
    expect(value.left).toBeGreaterThan(track.left);
    expect(value.right).toBeLessThan(track.right);
  });

  it('exposes its reading and what it means to assistive technology', () => {
    expect(el.getAttribute('role')).toBe('meter');
    expect(el.getAttribute('aria-label')).toBe('SLA');
    expect(el.getAttribute('aria-valuetext')).toBe('94.6%, On target');
    show({ value: undefined, displayValue: '—', caption: 'No data' });
    expect(el.getAttribute('aria-valuetext')).toBe('No data');
  });
});
