import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GlideDirective } from './glide.directive';

@Component({
  imports: [GlideDirective],
  template: `
    <div style="position: relative" [appGlide]="names().join()">
      @for (name of names(); track name) {
        <p style="height: 20px; margin: 0">{{ name }}</p>
      }
    </div>
  `,
})
class HostComponent {
  readonly names = signal(['a', 'b', 'c']);
}

describe('GlideDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let list: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.nativeElement.style.setProperty('--motion-glide', '700ms');
    list = fixture.nativeElement.querySelector('div');
    show('a', 'b', 'c');
  });

  const show = (...names: string[]) => {
    fixture.componentInstance.names.set(names);
    fixture.detectChanges();
    TestBed.tick();
  };
  const row = (name: string) =>
    [...list.querySelectorAll('p')].find((p) => p.textContent === name)!;
  const movementOf = (name: string) =>
    row(name)
      .getAnimations()
      .find((animation) => 'transform' in (animation.effect as KeyframeEffect).getKeyframes()[0]);
  const startOf = (name: string) =>
    (movementOf(name)?.effect as KeyframeEffect | undefined)?.getKeyframes()[0]['transform'];

  it('does nothing when the first ones arrive', () => {
    expect(list.getAnimations({ subtree: true })).toEqual([]);
  });

  it('lets each one glide from its old place, and leaves the others alone', () => {
    show('b', 'a', 'c');
    expect(startOf('a')).toBe('translate(0px, -20px)');
    expect(startOf('b')).toBe('translate(0px, 20px)');
    expect(startOf('c')).toBeUndefined();
  });

  it('starts from where one is when the order changes again on the way', () => {
    show('c', 'a', 'b');
    const movement = movementOf('c')!;
    movement.pause();
    movement.currentTime = 100;
    const { top } = row('c').getBoundingClientRect();
    const onTheWay = top - list.getBoundingClientRect().top;
    expect(onTheWay).toBeGreaterThan(0);
    expect(onTheWay).toBeLessThan(40);

    show('a', 'c', 'b');
    const [, y] = startOf('c')!
      .toString()
      .match(/, (-?[\d.]+)px/)!;
    expect(20 + Number(y)).toBeCloseTo(onTheWay, 0);
  });

  it('marks a row while it glides, for a background to pass over the others', () => {
    show('b', 'a', 'c');
    expect(row('a').classList).toContain('gliding');
    movementOf('a')!.onfinish!(new Event('finish') as AnimationPlaybackEvent);
    expect(row('a').classList).not.toContain('gliding');
  });

  it('fades a new one in, and one that is gone out before it leaves the page', () => {
    show('a', 'c', 'd');
    expect(row('d').getAnimations().length).toBe(1);
    const gone = row('b');
    expect(gone.ariaHidden).toBe('true');
    expect(gone.offsetTop).toBe(20);

    gone.getAnimations()[0].onfinish!(new Event('finish') as AnimationPlaybackEvent);
    expect(list.contains(gone)).toBeFalse();
    expect([...list.children].map((child) => child.textContent)).toEqual(['a', 'c', 'd']);
  });

  it('puts everything in its place at once when the system asks for less motion', () => {
    fixture.nativeElement.style.setProperty('--motion-glide', '0ms');
    show('c', 'a');
    expect(list.getAnimations({ subtree: true })).toEqual([]);
    expect([...list.children].map((child) => child.textContent)).toEqual(['c', 'a']);
  });
});
