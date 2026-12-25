import { CARD_COLOR, DEFAULT_BRAND, parseBrand, readableOnCard } from './brand';

describe('parseBrand', () => {
  let report: jasmine.Spy;
  beforeEach(() => (report = jasmine.createSpy()));
  const color = (value: unknown) => parseBrand({ color: value }, report).color;
  const logo = (value: unknown) => parseBrand({ logo: value }, report).logo;

  it('uses the default look when there is nothing in the file', () => {
    expect(parseBrand(undefined, report)).toEqual(DEFAULT_BRAND);
    expect(parseBrand({}, report)).toEqual(DEFAULT_BRAND);
    expect(report).not.toHaveBeenCalled();
  });

  for (const free of ['#5b8def', '#0b2e6b', '#7C3AED', '#0ea5e9', '#c026d3']) {
    it(`takes ${free}`, () => {
      expect(color(free)).toBe(free.toLowerCase());
      expect(report).not.toHaveBeenCalled();
    });
  }

  // Someone would run to a red number that is only red because the company is.
  for (const taken of [
    '#d22630',
    '#f2b544',
    '#ff6a00',
    '#16a34a',
    '#14b8a6',
    '#808080',
    '#000000',
  ]) {
    it(`refuses ${taken}, which already means something on the board`, () => {
      expect(color(taken)).toBe(DEFAULT_BRAND.color);
      expect(report).toHaveBeenCalledOnceWith(jasmine.stringContaining(taken));
    });
  }

  for (const wrong of ['blue', '#fff', 'red;background:url(x)', 5, null]) {
    it(`refuses ${JSON.stringify(wrong)}, which is no color`, () => {
      expect(color(wrong)).toBe(DEFAULT_BRAND.color);
      expect(report).toHaveBeenCalledTimes(1);
    });
  }

  it('takes the address of a logo, or the picture itself', () => {
    for (const address of [
      'assets/boards/dotone/logo.svg',
      'https://example.com/logo.png',
      'data:image/png;base64,AAAA',
    ]) {
      expect(logo(address)).toBe(address);
    }
    expect(report).not.toHaveBeenCalled();
  });

  it('refuses an address that is not one of a picture', () => {
    for (const wrong of ['javascript:alert(1)', 'data:text/html,<b>', 'blob:x', '', 7]) {
      expect(logo(wrong)).withContext(`${wrong}`).toBe(DEFAULT_BRAND.logo);
    }
    expect(report).toHaveBeenCalledTimes(5);
  });

  it('shows people as animals, or as initials when a company prefers that', () => {
    expect(parseBrand({ faces: 'initials' }, report).faces).toBe('initials');
    expect(report).not.toHaveBeenCalled();
    expect(parseBrand({ faces: 'cartoons' }, report).faces).toBe('animals');
    expect(report).toHaveBeenCalledOnceWith(jasmine.stringContaining('animals, initials'));
  });

  it('says so when a setting is misspelled', () => {
    parseBrand({ colour: '#5b8def' }, report);
    expect(report).toHaveBeenCalledOnceWith(jasmine.stringContaining('brand.colour is not known'));
  });
});

describe('readableOnCard', () => {
  it('leaves a color alone that is light enough', () => {
    expect(readableOnCard('#5b8def')).toBe('#5b8def');
    expect(readableOnCard('#7dd3fc')).toBe('#7dd3fc');
  });

  it('makes a dark one lighter, and keeps it the same kind of color', () => {
    const [red, green, blue] = readableOnCard('#0b2e6b')
      .match(/\w\w/g)!
      .map((part) => parseInt(part, 16));
    expect(red).toBeGreaterThan(0x0b);
    // A clear blue, and not the gray that it becomes when it is mixed with white.
    expect(blue - red).toBeGreaterThan(100);
    expect(blue).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(red);
  });
});

// They are written down twice, because TypeScript has to calculate with them.
describe('the colors in brand.ts', () => {
  const token = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  it('are the ones in _tokens.scss', () => {
    expect(token('--color-status-accent')).toBe(DEFAULT_BRAND.color);
    expect(token('--color-surface-1')).toBe(CARD_COLOR);
  });
});
