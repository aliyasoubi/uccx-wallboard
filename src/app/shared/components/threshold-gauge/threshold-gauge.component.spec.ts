import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ThresholdGaugeComponent } from './threshold-gauge.component';

describe('ThresholdGaugeComponent', () => {
  let fixture: ComponentFixture<ThresholdGaugeComponent>;
  let component: ThresholdGaugeComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ThresholdGaugeComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(ThresholdGaugeComponent);
    component = fixture.componentInstance;
  });

  function setBase(overrides: Record<string, unknown> = {}) {
    const defaults = {
      label: 'SLA',
      value: 94.6,
      displayValue: '94.6%',
      min: 0,
      max: 100,
      thresholds: { warning: 80, critical: 50 },
      severity: 'normal',
    };
    for (const [key, val] of Object.entries({ ...defaults, ...overrides })) {
      fixture.componentRef.setInput(key, val);
    }
  }

  it('renders the label and the formatted display value', () => {
    setBase();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('SLA');
    expect(text).toContain('94.6%');
  });

  it('exposes the value as an ARIA meter, not just a visual-only SVG', () => {
    setBase();
    fixture.detectChanges();
    const body: HTMLElement = fixture.nativeElement.querySelector('.gauge-body');
    expect(body.getAttribute('role')).toBe('meter');
    expect(body.getAttribute('aria-valuemin')).toBe('0');
    expect(body.getAttribute('aria-valuemax')).toBe('100');
    expect(body.getAttribute('aria-valuenow')).toBe('94.6');
    expect(body.getAttribute('aria-valuetext')).toBe('94.6%, Good');

    const svg: HTMLElement = fixture.nativeElement.querySelector('.gauge-svg');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws three threshold zones for a higher-is-better metric, red-to-green left-to-right', () => {
    setBase();
    fixture.detectChanges();
    const zones = component.zones();
    expect(zones.map((z) => z.key)).toEqual(['critical', 'warning', 'normal']);
    expect(zones.map((z) => z.colorVar)).toEqual([
      'var(--color-status-critical)',
      'var(--color-status-warning)',
      'var(--color-status-normal)',
    ]);
  });

  it('reverses the zone order for a lower-is-better metric', () => {
    // Unlike SLA/CSAT, a lower-is-better metric's critical floor is the
    // larger number (e.g. avgWaitSeconds: warning 30s, critical 60s) —
    // higher values are worse, not lower ones.
    setBase({ direction: 'lower-is-better', value: 20, thresholds: { warning: 30, critical: 60 } });
    fixture.detectChanges();
    const zones = component.zones();
    expect(zones.map((z) => z.key)).toEqual(['normal', 'warning', 'critical']);
  });

  it('places the marker at the leftmost point of the arc when the value is at the minimum', () => {
    setBase({ value: 0, min: 0, max: 100 });
    fixture.detectChanges();
    const point = component.markerPoint();
    expect(point.x).toBeCloseTo(22, 1);
    expect(point.y).toBeCloseTo(92, 1);
  });

  it('places the marker at the top of the arc when the value is at the midpoint', () => {
    setBase({ value: 50, min: 0, max: 100 });
    fixture.detectChanges();
    const point = component.markerPoint();
    expect(point.x).toBeCloseTo(100, 1);
    expect(point.y).toBeCloseTo(14, 1);
  });

  it('colors the marker and value by the passed-in severity, not by computing its own', () => {
    setBase({ severity: 'critical', value: 40 });
    fixture.detectChanges();
    expect(component.markerColor()).toBe('var(--color-status-critical)');
    expect(component.statusLabel()).toBe('Critical');
  });

  it('renders a muted, statusless state when hasData is false, instead of a false "Good"', () => {
    setBase({ hasData: false, value: 0, displayValue: '—' });
    fixture.detectChanges();
    expect(component.markerColor()).toBe('var(--color-text-muted)');
    expect(component.statusLabel()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('—');
    expect(fixture.nativeElement.querySelector('.gauge-status')).toBeNull();
  });

  it('clamps a value outside [min, max] instead of drawing the marker off the arc', () => {
    setBase({ value: 150 });
    fixture.detectChanges();
    const point = component.markerPoint();
    // 150 clamps to the max (ratio 1), i.e. the rightmost point of the arc.
    expect(point.x).toBeCloseTo(178, 1);
    expect(point.y).toBeCloseTo(92, 1);
  });
});
