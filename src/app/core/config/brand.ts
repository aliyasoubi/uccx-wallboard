import { readableOn, toHsl, toRgb } from './color';
import { Report, reportUnknown, toObject } from './parsing';
import { ThemeName, THEME_NAMES, THEMES } from './themes';

/** How people without a photo are shown. */
export const FACES = ['animals', 'initials'] as const;
export type Faces = (typeof FACES)[number];

/** What makes a board look like its company's. */
export interface Brand {
  theme: ThemeName;
  /** The address of a picture, or the picture itself as a data: address. */
  logo: string;
  /** Like #5b8def. Empty for the color of the theme. */
  color: string;
  faces: Faces;
}

export const DEFAULT_BRAND: Brand = {
  theme: 'midnight',
  logo: 'assets/logo.svg',
  color: '',
  faces: 'animals',
};

// Green, amber, red and gray are at 160, 39 and 356 degrees, and without any hue. A
// company's color stays clear of them, or an ordinary number would look like an alarm.
const FREE_HUES = { from: 185, to: 320 };
const MIN_COLORFULNESS = 0.3;

/** The "brand" block of a config file. */
export function parseBrand(raw: unknown, report: Report): Brand {
  const brand = toObject(raw, 'brand', report);
  reportUnknown(brand, Object.keys(DEFAULT_BRAND), 'brand.', report);
  const theme = parseChoice('theme', brand['theme'], THEME_NAMES, report);
  return {
    theme,
    logo: parseLogo(brand['logo'], report),
    color: parseColor(brand['color'], theme, report),
    faces: parseChoice('faces', brand['faces'], FACES, report),
  };
}

/** The color of the company, or that of the theme, so that it can be read on a card. */
export function accentOf({ theme, color }: Brand): string {
  const { card, accent } = THEMES[theme];
  return color ? readableOn(card, color) : accent;
}

// A picture can't run code, also not an SVG, as long as it is shown with <img>. Any
// other kind of address is refused.
function parseLogo(raw: unknown, report: Report): string {
  if (typeof raw === 'string' && /^(https?:\/\/|data:image\/|[^:]+$)/.test(raw.trim())) {
    return raw.trim();
  }
  if (raw !== undefined) {
    report('brand.logo has to be the address of a picture, so the default is used');
  }
  return DEFAULT_BRAND.logo;
}

function parseChoice<K extends 'theme' | 'faces'>(
  key: K,
  raw: unknown,
  known: readonly Brand[K][],
  report: Report,
): Brand[K] {
  if (known.includes(raw as Brand[K])) return raw as Brand[K];
  const usual = DEFAULT_BRAND[key];
  if (raw !== undefined) {
    report(`brand.${key} has to be one of ${known.join(', ')}, so ${usual} is used`);
  }
  return usual;
}

function parseColor(raw: unknown, theme: ThemeName, report: Report): string {
  if (raw === undefined) return DEFAULT_BRAND.color;
  if (typeof raw !== 'string' || !/^#[0-9a-f]{6}$/i.test(raw)) {
    report('brand.color has to be a color like #5b8def, so the one of the theme is used');
    return DEFAULT_BRAND.color;
  }
  if (!isFree(readableOn(THEMES[theme].card, raw))) {
    report(
      `brand.color ${raw} looks like the green, amber, red or gray that already mean something ` +
        'on the board, so the one of the theme is used. Blue, purple and pink are free',
    );
    return DEFAULT_BRAND.color;
  }
  return raw.toLowerCase();
}

function isFree(color: string): boolean {
  const rgb = toRgb(color);
  const { hue } = toHsl(rgb);
  // Not the saturation of HSL, which calls an almost white blue fully saturated.
  const colorful = 1 - Math.min(...rgb) / Math.max(...rgb);
  return colorful >= MIN_COLORFULNESS && hue >= FREE_HUES.from && hue <= FREE_HUES.to;
}
