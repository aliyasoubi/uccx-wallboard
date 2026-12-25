// The durations are tokens in _tokens.scss, for styles and scripts alike. They are zero
// when the system asks for reduced motion, which switches everything off in one place.
export function durationOf(element: Element, token: string): number {
  const value = getComputedStyle(element).getPropertyValue(token).trim();
  const number = parseFloat(value) || 0;
  return value.endsWith('ms') ? number : number * 1000;
}

/** For something that goes from one place to another. It starts gently, so that the eye
 * has caught it before it is fast. */
export const EASE = 'cubic-bezier(0.4, 0, 0.1, 1)';
