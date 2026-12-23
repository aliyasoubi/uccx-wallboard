import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MeterComponent } from './meter.component';

describe('MeterComponent', () => {
  let fixture: ComponentFixture<MeterComponent>;
  let component: MeterComponent;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MeterComponent] }).compileComponents();
    fixture = TestBed.createComponent(MeterComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.componentRef.setInput('label', 'SLA');
    fixture.componentRef.setInput('value', 94.6);
    fixture.componentRef.setInput('displayValue', '94.6%');
  });

  // Regression guard: "94.6 5.4" adds up to the path length, so the pattern
  // restarted at the very end and painted a stray dot there at any value.
  it('leaves a gap long enough that the dash pattern never restarts on the arc', () => {
    fixture.componentRef.setInput('warningValue', 80);
    fixture.componentRef.setInput('criticalValue', 50);
    fixture.detectChanges();
    const patterns = [component.valueDashArray(), ...component.zones().map((z) => z.dashArray)];
    for (const pattern of patterns) {
      expect(Number(pattern.split(' ')[1]))
        .withContext(pattern)
        .toBeGreaterThanOrEqual(100);
    }
  });

  it('draws no value arc at zero, where the round cap alone would leave a dot', () => {
    fixture.componentRef.setInput('value', 0);
    fixture.detectChanges();
    expect(el.querySelector('.dial-value')).toBeNull();
  });

  it('clamps out-of-range and non-finite values', () => {
    const filledFor = (value: number) => {
      fixture.componentRef.setInput('value', value);
      return component.filled();
    };
    expect([250, -5, NaN].map(filledFor)).toEqual([100, 0, 0]);
  });

  it('lays the critical, warning and normal zones end to end', () => {
    fixture.componentRef.setInput('warningValue', 80);
    fixture.componentRef.setInput('criticalValue', 50);
    expect(component.zones()).toEqual([
      { severity: 'critical', dashArray: '50 100', dashOffset: '0' },
      { severity: 'warning', dashArray: '30 100', dashOffset: '-50' },
      { severity: 'normal', dashArray: '20 100', dashOffset: '-80' },
    ]);
  });

  it('draws no zones unless both boundaries are given', () => {
    fixture.componentRef.setInput('warningValue', 80);
    expect(component.zones()).toEqual([]);
  });

  // Regression guard: as an HTML overlay the number outgrew a short dial and
  // covered it. Inside the SVG it can only scale together with the arc.
  it('keeps the value between the ends of the arc even in a very short box', () => {
    fixture.componentRef.setInput('displayValue', '100.0%');
    el.style.cssText = 'display: block; width: 300px; height: 60px';
    fixture.detectChanges();
    const value = el.querySelector('.meter-value')!.getBoundingClientRect();
    const track = el.querySelector('.dial-track')!.getBoundingClientRect();
    expect(value.width).toBeLessThan(track.width);
    expect(value.left).toBeGreaterThan(track.left);
    expect(value.right).toBeLessThan(track.right);
  });

  it('exposes its reading to assistive technology', () => {
    fixture.detectChanges();
    expect(el.getAttribute('role')).toBe('meter');
    expect(el.getAttribute('aria-label')).toBe('SLA');
    expect(el.getAttribute('aria-valuetext')).toBe('94.6%');
  });
});
