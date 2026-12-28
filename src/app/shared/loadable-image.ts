import { computed, Signal, signal } from '@angular/core';

/** A picture that may not load. It remembers which one failed, and not just that one did:
 * the next answer or a change of the settings can bring another one, which has to show. */
export function loadableImage(source: Signal<string | null>) {
  const failed = signal<string | null>(null);
  return {
    /** Its address, or null when there is none that works. */
    url: computed(() => (source() === failed() ? null : source()) || null),
    /** For the (error) of the <img>. */
    fail: () => failed.set(source()),
  };
}
