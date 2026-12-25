import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PAUSE_MS, PulseDirective } from './pulse.directive';

@Component({
  imports: [PulseDirective],
  template: `<i
    style="display: block; width: 200px"
    [appPulse]="value()"
    [appPulseTravel]="travel()"
  ></i>`,
})
class HostComponent {
  readonly value = signal(1);
  readonly travel = signal(0);
}

describe('PulseDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let time = 0;

  beforeEach(() => {
    time = 10_000;
    spyOn(performance, 'now').and.callFake(() => time);
    fixture = TestBed.createComponent(HostComponent);
    fixture.nativeElement.style.setProperty('--motion-pulse', '1200ms');
    change(1);
  });

  const change = (value: number) => {
    fixture.componentInstance.value.set(value);
    fixture.detectChanges();
    TestBed.tick();
  };
  const animations = () =>
    fixture.nativeElement
      .querySelector('i')
      .getAnimations()
      .map((animation: Animation) => (animation.effect as KeyframeEffect).getKeyframes());

  it('lights up when the value changes, not when there is a first one', () => {
    expect(animations().length).toBe(0);
    change(2);
    expect(animations().length).toBe(1);
    expect(animations()[0].map(({ opacity }: ComputedKeyframe) => opacity)).toEqual([
      '0',
      '1',
      '0',
    ]);
  });

  // With an update every second, the light would never go out.
  it('has a pause between two lights', () => {
    change(2);
    time += PAUSE_MS - 1;
    change(3);
    expect(animations().length).toBe(1);
    time += 1;
    change(4);
    expect(animations().length).toBe(2);
  });

  it('can travel by a share of its own width', () => {
    fixture.componentInstance.travel.set(0.75);
    change(2);
    expect(animations()[1].at(-1)['transform']).toBe('translateX(150px)');
  });

  it('stays dark when the system asks for less motion', () => {
    fixture.nativeElement.style.setProperty('--motion-pulse', '0ms');
    change(2);
    expect(animations().length).toBe(0);
  });
});
