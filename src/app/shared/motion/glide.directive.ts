import { afterRenderEffect, Directive, ElementRef, inject, input } from '@angular/core';
import { durationOf, EASE } from './motion';

interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Lets the children of an element glide to their new places when the order changes, so
// that the eye can follow a row that becomes urgent. New ones fade in, and ones that are
// gone fade out. Only `transform` and `opacity` move, which costs no layout.
//
// The element needs `position: relative`, for the ones that fade out. While a child
// glides it has the class `gliding`: give it a background there, because it passes over
// the others.
@Directive({ selector: '[appGlide]' })
export class GlideDirective {
  /** Changes when the children change places: their names in order, for example. */
  readonly appGlide = input.required<string>();

  private readonly parent: HTMLElement = inject(ElementRef).nativeElement;
  private readonly leaving = new Set<HTMLElement>();
  private readonly moves = new WeakMap<HTMLElement, Animation>();
  private places = new Map<HTMLElement, Place>();

  constructor() {
    // Runs once Angular has moved the children, and only when the order has changed.
    afterRenderEffect({
      read: () => {
        this.appGlide();
        this.glide();
      },
    });
  }

  private glide(): void {
    const before = this.places;
    this.places = this.measure();
    const duration = durationOf(this.parent, '--motion-glide');
    // Nothing glides when the first ones arrive: the card itself is just coming in.
    if (duration === 0 || before.size === 0) return;

    // First ask where all of them are, and only then change anything.
    const moving = [...this.places].flatMap(([child, { x, y }]) => {
      const from = before.get(child);
      if (!from || (from.x === x && from.y === y)) return [];
      const { x: aheadX, y: aheadY } = this.offsetOf(child);
      return [{ child, x: from.x + aheadX - x, y: from.y + aheadY - y }];
    });
    for (const { child, x, y } of moving) this.move(child, x, y, duration);
    for (const child of this.places.keys()) {
      if (!before.has(child)) child.animate({ opacity: [0, 1] }, { duration });
    }
    for (const [child, place] of before) {
      if (!this.places.has(child)) this.fadeOut(child, place, duration / 2);
    }
  }

  /** How far a child is from its place while it still glides to it, so that a change on
   * the way starts from where it is and nothing jumps. */
  private offsetOf(child: HTMLElement): { x: number; y: number } {
    if (!this.moves.has(child)) return { x: 0, y: 0 };
    const { m41, m42 } = new DOMMatrix(getComputedStyle(child).transform);
    return { x: m41, y: m42 };
  }

  private move(child: HTMLElement, x: number, y: number, duration: number): void {
    this.moves.get(child)?.cancel();
    const transform = [`translate(${x}px, ${y}px)`, 'translate(0, 0)'];
    const movement = child.animate({ transform }, { duration, easing: EASE });
    this.moves.set(child, movement);
    child.classList.add('gliding');
    movement.onfinish = () => {
      this.moves.delete(child);
      child.classList.remove('gliding');
    };
  }

  private measure(): Map<HTMLElement, Place> {
    const children = Array.from(this.parent.children) as HTMLElement[];
    return new Map(
      children
        .filter((child) => !this.leaving.has(child))
        .map((child) => {
          const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = child;
          return [child, { x, y, width, height }];
        }),
    );
  }

  // Angular has already taken it out of the page. It comes back as a picture of itself.
  private fadeOut(child: HTMLElement, { x, y, width, height }: Place, duration: number): void {
    child.ariaHidden = 'true';
    Object.assign(child.style, {
      position: 'absolute',
      left: `${x}px`,
      top: `${y}px`,
      width: `${width}px`,
      height: `${height}px`,
      margin: '0',
    });
    this.leaving.add(child);
    this.parent.append(child);
    child.animate({ opacity: [1, 0] }, { duration, fill: 'forwards' }).onfinish = () => {
      this.leaving.delete(child);
      child.remove();
    };
  }
}
