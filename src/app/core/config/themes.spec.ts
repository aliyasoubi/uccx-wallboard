import { contrast, MIN_CONTRAST, Rgb, toRgb } from './color';
import { THEME_NAMES, THEMES } from './themes';

describe('the themes', () => {
  let host: HTMLElement;
  beforeEach(() => document.body.append((host = document.createElement('div'))));
  afterEach(() => host.remove());

  const token = (name: string) => getComputedStyle(host).getPropertyValue(`--color-${name}`).trim();
  const rgb = (name: string) => toRgb(token(name));

  for (const name of THEME_NAMES) {
    describe(THEMES[name].label, () => {
      beforeEach(() => (host.dataset['theme'] = name));

      // They are written down twice, because TypeScript has to calculate with them.
      it('has the same colors in themes.ts and in the styles', () => {
        expect(token('surface-1')).toBe(THEMES[name].card);
        expect(token('status-accent')).toBe(THEMES[name].accent);
      });

      it('can be read everywhere', () => {
        const everywhere = ['surface-0', 'surface-1', 'surface-1-low', 'surface-2'];
        const onCards = everywhere.slice(0, 3);
        const texts = {
          ...{ 'text-primary': everywhere, 'text-secondary': everywhere },
          ...{ 'text-muted': everywhere, 'status-neutral': everywhere },
          ...{ 'status-normal': onCards, 'status-warning': onCards },
          ...{ 'status-critical': onCards, 'status-accent': onCards },
        };
        for (const [text, places] of Object.entries(texts)) {
          for (const place of places) {
            expect(contrast(rgb(text), rgb(place)))
              .withContext(`${text} on ${place}`)
              .toBeGreaterThanOrEqual(MIN_CONTRAST);
          }
        }
      });

      it('can be read on the red row of a table', () => {
        host.style.background = 'var(--color-status-critical-bg)';
        // color(srgb 0.95 0.44 0.48 / 0.14)
        const parts = getComputedStyle(host)
          .backgroundColor.match(/[\d.]+/g)!
          .map(Number);
        const [share, card] = [parts[3], rgb('surface-1')];
        const row = card.map((c, i) => parts[i] * 255 * share + c * (1 - share)) as Rgb;
        for (const text of ['status-critical', 'status-warning', 'text-primary']) {
          expect(contrast(rgb(text), row))
            .withContext(text)
            .toBeGreaterThanOrEqual(MIN_CONTRAST);
        }
      });
    });
  }
});
