import { afterRenderEffect, Directive, ElementRef, inject, input } from '@angular/core';
import { durationOf } from './motion';

/** Not more often than this, or a light that means "something happened" is always on. */
export const PAUSE_MS = 2500;

// Lights up its element for a moment when a value changes: a call that came in, or an
// update that arrived. The element is a light behind the number, never the number
// itself, which stays readable all the time. Its own style has `opacity: 0`.
@Directive({ selector: '[appPulse]' })
export class PulseDirective {
  readonly appPulse = input.required<unknown>();
  /** For a light that travels: how far to the right, as a share of its own width. */
  readonly appPulseTravel = input(0);

  constructor() {
    const element: HTMLElement = inject(ElementRef).nativeElement;
    let isFirst = true;
    let last = -Infinity;
    afterRenderEffect(() => {
      this.appPulse();
      const duration = durationOf(element, '--motion-pulse');
      const now = performance.now();
      if (!isFirst && duration > 0 && now - last >= PAUSE_MS) {
        last = now;
        element.animate({ opacity: [0, 1, 0], offset: [0, 0.15, 1] }, { duration });
        // In pixels: the graphics card can't move something by a percentage on its own.
        const distance = this.appPulseTravel() * element.offsetWidth;
        if (distance > 0) {
          const transform = ['none', `translateX(${distance}px)`];
          element.animate({ transform }, { duration, easing: 'ease-in-out' });
        }
      }
      isFirst = false;
    });
  }
}
