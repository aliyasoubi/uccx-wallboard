import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_BRAND } from '../../../app/core/config/brand';
import { THEME_NAMES, THEMES } from '../../../app/core/config/themes';
import { CompanyDraft } from '../../companies/company-draft';
import { buildDraft } from '../../testing/companies';
import { AppearanceComponent, MAX_LOGO_KB } from './appearance.component';

describe('AppearanceComponent', () => {
  let fixture: ComponentFixture<AppearanceComponent>;
  let company: CompanyDraft;

  beforeEach(() => {
    fixture = TestBed.createComponent(AppearanceComponent);
    company = buildDraft();
    fixture.componentRef.setInput('company', company);
    fixture.detectChanges();
  });

  const brand = () => company.config().brand;
  const text = () => fixture.nativeElement.textContent as string;
  const color = (): HTMLInputElement => fixture.nativeElement.querySelector('[type="color"]');
  const button = (label: string): HTMLButtonElement | undefined =>
    [...fixture.nativeElement.querySelectorAll('button')].find(
      (found) => found.textContent.trim() === label,
    );
  const choose = (name: string, nth: number) => {
    fixture.nativeElement.querySelectorAll(`[name="${name}"]`)[nth].click();
    fixture.detectChanges();
  };
  const pick = (value: string) => {
    color().value = value;
    color().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const upload = async (file?: File) => {
    const input = { files: file ? [file] : [], value: 'x' };
    await fixture.componentInstance.setLogo(input as unknown as HTMLInputElement);
    fixture.detectChanges();
    return input;
  };

  it('changes the color, and leaves the logo alone', () => {
    pick('#7c3aed');
    expect(brand()).toEqual({ ...DEFAULT_BRAND, color: '#7c3aed' });
  });

  it('offers every theme, and changes only that', () => {
    const labels = [...fixture.nativeElement.querySelectorAll('.theme')] as HTMLElement[];
    expect(labels.map((label) => label.textContent!.trim())).toEqual(
      THEME_NAMES.map((name) => THEMES[name].label),
    );
    choose('theme', 3);
    expect(brand()).toEqual({ ...DEFAULT_BRAND, theme: 'dracula' });
  });

  it('says beside the color what is wrong with it', () => {
    pick('#d22630');
    expect(text()).toContain('looks like the green, amber, red or gray');
    pick('#7c3aed');
    expect(text()).not.toContain('looks like');
  });

  // The address in the settings is meant from the page of a board, and this is another page.
  it('finds a logo that is a file of the board', () => {
    const src = () => fixture.nativeElement.querySelector('.logo').getAttribute('src');
    expect(src()).toBe(`preview/${DEFAULT_BRAND.logo}`);
    company.change({ brand: { ...DEFAULT_BRAND, logo: 'https://acme.example/logo.svg' } });
    fixture.detectChanges();
    expect(src()).toBe('https://acme.example/logo.svg');
  });

  it('has the color of the theme until the company has one, and goes back to it', () => {
    choose('theme', 3);
    expect(color().value).toBe(THEMES.dracula.accent);
    expect(button("Use the theme's color")).toBeUndefined();

    pick('#7c3aed');
    expect(color().value).toBe('#7c3aed');
    button("Use the theme's color")!.click();
    fixture.detectChanges();
    expect(brand().color).toBe('');
    expect(color().value).toBe(THEMES.dracula.accent);
  });

  it('puts the picture itself in the settings, so that there is one file to copy', async () => {
    const input = await upload(new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }));
    expect(brand().logo).toBe(`data:image/svg+xml;base64,${btoa('<svg/>')}`);
    expect(fixture.nativeElement.querySelector('.logo').src).toBe(brand().logo);
    expect(input.value).toBe('');
  });

  it('refuses a file that is too large or no picture, and says why', async () => {
    await upload(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    expect(text()).toContain('notes.txt is not a picture');
    await upload(new File(['x'.repeat(MAX_LOGO_KB * 1024 + 1)], 'big.png', { type: 'image/png' }));
    expect(text()).toContain('big.png is larger than');
    expect(brand()).toEqual(DEFAULT_BRAND);

    await upload(new File(['x'], 'small.png', { type: 'image/png' }));
    expect(text()).not.toContain('big.png');
  });

  it('changes nothing when no file is chosen', async () => {
    await upload();
    expect(company.canUndo()).toBeFalse();
  });

  it('removes a logo, and what was wrong with the last file', async () => {
    expect(button('Remove')).toBeUndefined();
    await upload(new File(['x'], 'small.png', { type: 'image/png' }));
    await upload(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    button('Remove')!.click();
    fixture.detectChanges();
    expect(brand()).toEqual(DEFAULT_BRAND);
    expect(text()).not.toContain('notes.txt');
  });

  it('shows people as animals or as initials, and what that looks like', () => {
    const examples = [...fixture.nativeElement.querySelectorAll('app-avatar')] as HTMLElement[];
    expect(examples[0].querySelector('svg')).not.toBeNull();
    expect(examples[1].textContent).toContain('ED');
    choose('faces', 1);
    expect(brand().faces).toBe('initials');
  });
});
