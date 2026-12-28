import { accentOf, DEFAULT_BRAND, parseBrand } from './brand';
import { THEMES } from './themes';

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

  it('takes a theme that there is, and no other', () => {
    expect(parseBrand({ theme: 'nord' }, report).theme).toBe('nord');
    expect(report).not.toHaveBeenCalled();
    expect(parseBrand({ theme: 'toString' }, report).theme).toBe('midnight');
    expect(report).toHaveBeenCalledOnceWith(jasmine.stringContaining('midnight, graphite, nord'));
  });

  it('says so when a setting is misspelled', () => {
    parseBrand({ colour: '#5b8def' }, report);
    expect(report).toHaveBeenCalledOnceWith(jasmine.stringContaining('brand.colour is not known'));
  });
});

describe('accentOf', () => {
  it('is the color of the theme until a company has its own', () => {
    expect(accentOf(DEFAULT_BRAND)).toBe(THEMES.midnight.accent);
    expect(accentOf({ ...DEFAULT_BRAND, theme: 'dracula' })).toBe(THEMES.dracula.accent);
    expect(accentOf({ ...DEFAULT_BRAND, theme: 'dracula', color: '#a78bfa' })).toBe('#a78bfa');
  });

  it('makes a color darker on a light theme, and lighter on a dark one', () => {
    expect(accentOf({ ...DEFAULT_BRAND, color: '#0b2e6b' })).not.toBe('#0b2e6b');
    expect(accentOf({ ...DEFAULT_BRAND, theme: 'light', color: '#0b2e6b' })).toBe('#0b2e6b');
    expect(accentOf({ ...DEFAULT_BRAND, theme: 'light', color: '#a78bfa' })).not.toBe('#a78bfa');
  });
});
