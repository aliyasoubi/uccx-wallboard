import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_BRAND } from '../../core/config/brand';
import { BrandFormComponent, MAX_LOGO_KB } from './brand-form.component';

describe('BrandFormComponent', () => {
  let fixture: ComponentFixture<BrandFormComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(BrandFormComponent);
    fixture.componentRef.setInput('brand', DEFAULT_BRAND);
    fixture.detectChanges();
  });

  const brand = () => fixture.componentInstance.brand();
  const text = () => fixture.nativeElement.textContent as string;
  const reset = (): HTMLButtonElement | null => fixture.nativeElement.querySelector('button');
  const pick = (color: string) => {
    const input = fixture.nativeElement.querySelector('[type="color"]');
    input.value = color;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const choose = async (file?: File) => {
    const input = { files: file ? [file] : [], value: 'x' };
    await fixture.componentInstance.setLogo(input as unknown as HTMLInputElement);
    fixture.detectChanges();
    return input;
  };

  it('changes the color, and leaves the logo alone', () => {
    pick('#7c3aed');
    expect(brand()).toEqual({ ...DEFAULT_BRAND, color: '#7c3aed' });
  });

  it('says when a color has to be lighter than the company chose', () => {
    expect(text()).not.toContain('a little lighter');
    pick('#0b2e6b');
    expect(text()).toContain('a little lighter');
  });

  it('puts the picture itself in the settings, so that there is one file to copy', async () => {
    const input = await choose(new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }));
    expect(brand().logo).toBe(`data:image/svg+xml;base64,${btoa('<svg/>')}`);
    expect(fixture.nativeElement.querySelector('.logo').src).toBe(brand().logo);
    expect(input.value).toBe('');
  });

  it('refuses a file that is too large or no picture, and says why', async () => {
    await choose(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    expect(text()).toContain('notes.txt is not a picture');
    await choose(new File(['x'.repeat(MAX_LOGO_KB * 1024 + 1)], 'big.png', { type: 'image/png' }));
    expect(text()).toContain('big.png is larger than');
    expect(brand()).toEqual(DEFAULT_BRAND);

    await choose(new File(['x'], 'small.png', { type: 'image/png' }));
    expect(text()).not.toContain('big.png');
  });

  it('changes nothing when no file is chosen', async () => {
    await choose();
    expect(brand()).toBe(DEFAULT_BRAND);
  });

  it('shows people as animals or as initials, and what that looks like', () => {
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('.examples svg').length).toBeGreaterThan(0);
    element.querySelectorAll<HTMLInputElement>('[name="faces"]')[1].click();
    fixture.detectChanges();
    expect(brand().faces).toBe('initials');
    expect(element.querySelector('.examples')!.textContent).toContain('ED');
    expect(reset()).not.toBeNull();
  });

  it('goes back to the default look', () => {
    expect(reset()).toBeNull();
    pick('#7c3aed');
    reset()!.click();
    fixture.detectChanges();
    expect(brand()).toEqual(DEFAULT_BRAND);
    expect(reset()).toBeNull();
  });
});
