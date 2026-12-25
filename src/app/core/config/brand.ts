import { Report, reportUnknown, toObject } from './parsing';

/** How people without a photo are shown. */
export const FACES = ['animals', 'initials'] as const;
export type Faces = (typeof FACES)[number];

/** What makes a board look like its company's. */
export interface Brand {
  /** The address of a picture, or the picture itself as a data: address. */
  logo: string;
  /** Like #5b8def. Takes the place of the blue. */
  color: string;
  faces: Faces;
}

// The color is --color-status-accent in _tokens.scss, and brand.spec.ts compares them.
export const DEFAULT_BRAND: Brand = {
  logo: 'assets/logo.svg',
  color: '#5b8def',
  faces: 'animals',
};

/** --color-surface-1 in _tokens.scss: the lightest that a card gets behind small text. */
export const CARD_COLOR = '#101f38';

// The smallest contrast for small text (WCAG AA).
const MIN_CONTRAST = 4.5;

// Green, amber, red and gray are at 160, 39 and 356 degrees, and without any hue. A
// company's color stays clear of them, or an ordinary number would look like an alarm.
const FREE_HUES = { from: 185, to: 320 };
const MIN_COLORFULNESS = 0.3;

type Rgb = [number, number, number];

/** The "brand" block of a config file. */
export function parseBrand(raw: unknown, report: Report): Brand {
  const brand = toObject(raw, 'brand', report);
  reportUnknown(brand, Object.keys(DEFAULT_BRAND), 'brand.', report);
  return {
    logo: parseLogo(brand['logo'], report),
    color: parseColor(brand['color'], report),
    faces: parseFaces(brand['faces'], report),
  };
}

// As light as it has to be to read it on a dark card. Many company colors are made for
// white paper, and a navy blue would disappear here. Only the lightness changes: mixed
// with white, a navy turns gray.
export function readableOnCard(color: string): string {
  const { hue, saturation, lightness } = toHsl(toRgb(color));
  const card = toRgb(CARD_COLOR);
  for (let light = lightness; light < 1; light += 0.01) {
    const lighter = toRgbFromHsl(hue, saturation, light);
    if (contrast(lighter, card) >= MIN_CONTRAST) return toHex(lighter);
  }
  return '#ffffff';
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

function parseFaces(raw: unknown, report: Report): Faces {
  if (FACES.includes(raw as Faces)) return raw as Faces;
  if (raw !== undefined) {
    const { faces } = DEFAULT_BRAND;
    report(`brand.faces has to be one of ${FACES.join(', ')}, so ${faces} is used`);
  }
  return DEFAULT_BRAND.faces;
}

function parseColor(raw: unknown, report: Report): string {
  if (raw === undefined) return DEFAULT_BRAND.color;
  if (typeof raw !== 'string' || !/^#[0-9a-f]{6}$/i.test(raw)) {
    report('brand.color has to be a color like #5b8def, so the default is used');
    return DEFAULT_BRAND.color;
  }
  if (!isFree(readableOnCard(raw))) {
    report(
      `brand.color ${raw} looks like the green, amber, red or gray that already mean something ` +
        'on the board, so the default is used. Blue, purple and pink are free',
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

function toRgb(hex: string): Rgb {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

function toHex(color: Rgb): string {
  return `#${color.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

/** The hue in degrees, the rest from 0 to 1. */
function toHsl(color: Rgb): { hue: number; saturation: number; lightness: number } {
  const [red, green, blue] = color.map((part) => part / 255);
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const range = max - min;
  const lightness = (max + min) / 2;
  if (range === 0) return { hue: 0, saturation: 0, lightness };

  let sixth = (red - green) / range + 4;
  if (max === red) sixth = ((green - blue) / range + 6) % 6;
  else if (max === green) sixth = (blue - red) / range + 2;
  return { hue: sixth * 60, saturation: range / (1 - Math.abs(2 * lightness - 1)), lightness };
}

function toRgbFromHsl(hue: number, saturation: number, lightness: number): Rgb {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  const part = (offset: number) => {
    const place = (offset + hue / 30) % 12;
    return 255 * (lightness - reach * Math.max(-1, Math.min(place - 3, 9 - place, 1)));
  };
  return [part(0), part(8), part(4)];
}

// Both as WCAG defines them.
function contrast(a: Rgb, b: Rgb): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

function luminance(color: Rgb): number {
  const [red, green, blue] = color.map((part) => {
    const share = part / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
