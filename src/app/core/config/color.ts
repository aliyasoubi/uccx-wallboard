// The arithmetic of colors, for the ones that a company chooses.

// The smallest contrast for small text (WCAG AA).
export const MIN_CONTRAST = 4.5;

export type Rgb = [number, number, number];

// As light, or on a light card as dark, as it has to be to read it there. Many company
// colors are made for white paper, and a navy blue would disappear on a dark card. Only
// the lightness changes: mixed with white, a navy turns gray.
export function readableOn(card: string, color: string): string {
  const behind = toRgb(card);
  const isDark = luminance(behind) < 0.18;
  const { hue, saturation, lightness } = toHsl(toRgb(color));
  for (let light = lightness; light > 0 && light < 1; light += isDark ? 0.01 : -0.01) {
    const readable = toRgbFromHsl(hue, saturation, light);
    if (contrast(readable, behind) >= MIN_CONTRAST) return toHex(readable);
  }
  return isDark ? '#ffffff' : '#000000';
}

export function toRgb(hex: string): Rgb {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

function toHex(color: Rgb): string {
  return `#${color.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

/** The hue in degrees, the rest from 0 to 1. */
export function toHsl(color: Rgb): { hue: number; saturation: number; lightness: number } {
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
export function contrast(a: Rgb, b: Rgb): number {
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
