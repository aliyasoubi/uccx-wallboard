import { contrast, MIN_CONTRAST, Rgb } from '../../app/core/config/color';

describe('the colors of the admin', () => {
  let host: HTMLElement;
  beforeEach(() => document.body.append((host = document.createElement('div'))));
  afterEach(() => host.remove());

  const rgb = (name: string): Rgb => {
    host.style.color = `var(--color-${name})`;
    return getComputedStyle(host).color.match(/\d+/g)!.map(Number) as Rgb;
  };
  const expectReadable = (text: string, place: string) =>
    expect(contrast(rgb(text), rgb(place)))
      .withContext(`${text} on ${place}`)
      .toBeGreaterThanOrEqual(MIN_CONTRAST);

  for (const scheme of ['light', 'dark']) {
    it(`can be read when it is ${scheme}`, () => {
      host.style.colorScheme = scheme;
      for (const text of ['text-primary', 'text-secondary']) {
        for (const place of ['surface-0', 'surface-1', 'surface-2']) expectReadable(text, place);
      }
      const states = ['normal', 'warning', 'critical', 'accent'].map((name) => `status-${name}`);
      for (const text of ['text-muted', ...states]) {
        for (const place of ['surface-0', 'surface-1']) expectReadable(text, place);
      }
      expectReadable('on-primary', 'primary');
    });
  }
});
