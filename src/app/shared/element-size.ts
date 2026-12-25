import { effect, ElementRef, signal, Signal } from '@angular/core';

export interface Size {
  width: number;
  height: number;
}

/** The size of an element in rem, always up to date. Zero while it is not on screen.
 *
 * Only for an element that gets its size from outside. One that is as large as its
 * content would change the content, which changes the size, and so on. */
export function elementSize(element: Signal<ElementRef<HTMLElement> | undefined>): Signal<Size> {
  const size = signal<Size>(
    { width: 0, height: 0 },
    { equal: (a, b) => a.width === b.width && a.height === b.height },
  );
  effect((onCleanup) => {
    const target = element()?.nativeElement;
    if (!target) return;
    const observer = new ResizeObserver(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      size.set({ width: target.clientWidth / rem, height: target.clientHeight / rem });
    });
    observer.observe(target);
    onCleanup(() => observer.disconnect());
  });
  return size.asReadonly();
}

// Below this width the board stacks and scrolls (board.component.scss). There is no
// height to fit into then.
export function isStacked(): boolean {
  return matchMedia('(max-width: 1000px)').matches;
}
