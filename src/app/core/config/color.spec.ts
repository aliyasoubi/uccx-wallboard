import { contrast, MIN_CONTRAST, readableOn, toRgb } from './color';

describe('readableOn', () => {
  const dark = '#101f38';
  const light = '#ffffff';

  it('leaves a color alone that can be read', () => {
    expect(readableOn(dark, '#5b8def')).toBe('#5b8def');
    expect(readableOn(dark, '#7dd3fc')).toBe('#7dd3fc');
    expect(readableOn(light, '#0b2e6b')).toBe('#0b2e6b');
  });

  it('makes a dark one lighter, and keeps it the same kind of color', () => {
    const [red, green, blue] = toRgb(readableOn(dark, '#0b2e6b'));
    expect(red).toBeGreaterThan(0x0b);
    // A clear blue, and not the gray that it becomes when it is mixed with white.
    expect(blue - red).toBeGreaterThan(100);
    expect(blue).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(red);
  });

  it('makes a light one darker on a light card', () => {
    const darker = toRgb(readableOn(light, '#7dd3fc'));
    expect(contrast(darker, toRgb(light))).toBeGreaterThanOrEqual(MIN_CONTRAST);
    expect(darker[2]).toBeGreaterThan(darker[0] + 100);
  });

  it('finds something for black on black and white on white', () => {
    expect(readableOn(dark, '#000000')).not.toBe('#000000');
    expect(readableOn(light, '#ffffff')).not.toBe('#ffffff');
  });
});
