import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Measure } from '../../../core/metrics/metric';
import { charactersOf, MetricTileComponent } from './metric-tile.component';

const incoming: Measure = {
  field: 'incoming',
  label: 'Incoming',
  kind: 'count',
  reading: 102,
  value: '102',
  isPart: false,
  severity: 'normal',
  urgency: 0,
  now: false,
  icon: 'ti-phone-incoming',
};

describe('MetricTileComponent', () => {
  let fixture: ComponentFixture<MetricTileComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(MetricTileComponent);
    element = fixture.nativeElement;
  });

  const show = (changes: Partial<Measure> = {}) => {
    fixture.componentRef.setInput('measure', { ...incoming, ...changes });
    fixture.detectChanges();
    TestBed.tick();
  };
  const find = (selector: string) => element.querySelector<HTMLElement>(selector);
  const text = (selector: string) => find(selector)!.textContent!.trim();

  it('shows the number with its name and icon', () => {
    show();
    expect([text('.label'), text('.value')]).toEqual(['Incoming', '102']);
    expect(find('.label .ti-phone-incoming')).not.toBeNull();
    show({ icon: '' });
    expect(find('.label app-icon')).toBeNull();
  });

  it('names a severity with an icon as well as a color, and only when there is one', () => {
    show();
    expect(find('.alert-icon')).toBeNull();
    expect(find('.value')!.style.color).toBe('');
    show({ severity: 'warning' });
    expect(find('.alert-icon')!.getAttribute('aria-label')).toBe('Warning');
    show({ severity: 'critical' });
    expect(find('.value')!.style.color).toBe('var(--color-status-critical)');
  });

  it('shows how large a part it is, as a bar and as a percentage', () => {
    show();
    expect(find('.share')).toBeNull();
    show({ isPart: true, share: 0.96, percent: '96%' });
    expect(find('.bar .fill')!.style.transform).toBe('scaleX(0.96)');
    expect(text('.share')).toBe('96%');
    show({ isPart: true, share: 0, percent: '0%' });
    expect(find('.bar .fill')!.style.transform).toBe('scaleX(0)');
  });

  it('keeps the space of the bar while there is no data, and draws none', () => {
    show({ isPart: true });
    expect(find('.share')).not.toBeNull();
    expect(find('.bar')).toBeNull();
  });

  it('lights up when a call came in, but not when somebody waits another second', () => {
    const lights = () => find('.glow')!.getAnimations().length;
    show({ reading: 102 });
    expect(lights()).toBe(0);
    show({ reading: 103 });
    expect(lights()).toBe(1);

    fixture = TestBed.createComponent(MetricTileComponent);
    element = fixture.nativeElement;
    show({ kind: 'duration', reading: 10 });
    show({ kind: 'duration', reading: 11 });
    expect(lights()).toBe(0);
  });

  it('shrinks a long value to stay inside a narrow tile', () => {
    element.style.cssText = 'display: block; width: 100px';
    document.body.append(element);
    show({ value: '1:23:45:67', severity: 'critical' });
    const value = find('.value')!;
    expect(value.scrollWidth).toBeLessThanOrEqual(find('.tile')!.clientWidth);
  });

  it('can be as small as a longer neighbor', () => {
    const measures = [incoming, { ...incoming, value: '118,456', severity: 'critical' as const }];
    expect(charactersOf([incoming])).toBe(3);
    expect(charactersOf(measures)).toBeGreaterThan(7);
    expect(charactersOf([])).toBe(1);
  });
});
