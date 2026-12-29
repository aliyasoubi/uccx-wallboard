import { TestBed } from '@angular/core/testing';
import { AdminApi } from './admin-api';
import { AdminComponent } from './admin.component';
import { Companies } from './companies/companies';
import { CompanyDraft } from './companies/company-draft';
import { HOME, MENU, Navigation } from './navigation';
import { buildSaved } from './testing/companies';
import { showForm } from './testing/form';

describe('AdminComponent', () => {
  let api: jasmine.SpyObj<AdminApi>;
  let page: ReturnType<typeof showForm<AdminComponent>>;

  const go = (address: string) => {
    TestBed.inject(Navigation).go(address);
    page.set({});
  };
  const company = (): CompanyDraft => TestBed.inject(Companies).current()!;
  const change = (changes: Parameters<CompanyDraft['change']>[0]) => {
    company().change(changes);
    page.set({});
  };
  const heading = () => page.find('h1')!.textContent;

  beforeEach(async () => {
    location.hash = HOME;
    api = jasmine.createSpyObj<AdminApi>('AdminApi', ['load', 'save', 'preview']);
    api.load.and.resolveTo({
      version: '1.2.3',
      companies: [
        buildSaved({ config: { title: 'Acme' } }),
        { name: 'beta', revision: '1', config: { title: 5 } },
      ],
    });
    api.preview.and.resolveTo({});
    TestBed.configureTestingModule({ providers: [{ provide: AdminApi, useValue: api }] });
    page = showForm(AdminComponent);
    await page.settle();
  });
  afterEach(() => (location.hash = ''));

  it('starts with all companies, and says which version this is', () => {
    expect([heading(), document.title]).toEqual(['Companies', 'Companies · Wallboard admin']);
    expect(page.find('nav')!.textContent).toContain('Version 1.2.3');
    expect(page.button('Save')).toBeUndefined();
  });

  for (const { name, label } of MENU.flatMap(({ pages }) => [...pages])) {
    it(`has a page for ${label}`, () => {
      go(`#/acme/${name}`);
      expect(heading()).toBe(label);
      expect(document.title).toBe(`${label} · Acme · Wallboard admin`);
      expect(page.find('[aria-current="page"]')!.textContent!.trim()).toBe(label);
      expect(page.find('main > h1 + *')!.childElementCount).toBeGreaterThan(0);
    });
  }

  it('goes back to the list for a company that is gone', () => {
    go('#/gone/data');
    expect(heading()).toBe('Companies');
  });

  // As with a new page. Otherwise the keyboard and a screen reader stay in the menu.
  it('starts at the heading of a new page, but not after every change', () => {
    document.body.append(page.host);
    go('#/acme/general');
    expect(document.activeElement).toBe(page.find('h1'));
    const field = page.find('main input')!;
    field.focus();
    change({ title: 'New' });
    expect(document.activeElement).toBe(field);
    page.host.remove();
  });

  it('starts each page anew for another company', () => {
    go('#/acme/layout');
    page.press('Queues');
    go('#/beta/layout');
    expect(page.find('.tools h2')!.textContent).toBe('Cards');
  });

  it('saves with the button or the keyboard, only what is changed and has no mistakes', async () => {
    const keys = () =>
      page.host.querySelector('main')!.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 's',
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    go('#/acme/general');
    keys();
    change({ title: 5 as never });
    keys();
    expect(page.button('Save')!.disabled).toBeTrue();
    expect(page.find('nav .count')!.textContent).toBe('1');
    expect(api.save).not.toHaveBeenCalled();

    change({ title: 'New' });
    expect(page.find('nav .count')).toBeNull();
    api.save.and.resolveTo(buildSaved({ config: { title: 'New' } }));
    page.press('Save');
    await page.settle();
    change({ title: 'Newer' });
    keys();
    await page.settle();
    expect(api.save).toHaveBeenCalledTimes(2);
  });

  it('says why something could not be saved', async () => {
    go('#/acme/general');
    change({ title: 'New' });
    api.save.and.rejectWith(new Error('No room'));
    page.press('Save');
    await page.settle();
    expect(page.find('[role="alert"]')!.textContent).toBe('No room');
    expect(page.find('header')!.textContent).toContain('Not saved');
  });

  it('goes to the page of the change that is undone or done again', () => {
    go('#/acme/general');
    expect([page.button('Undo')!.disabled, page.button('Redo')!.disabled]).toEqual([true, true]);
    page.enter('main input', 'New');
    go('#/acme/data');
    page.press('Undo');
    expect([heading(), page.find<HTMLInputElement>('main input')!.value]).toEqual([
      ...['General', 'Acme'],
    ]);
    go('#/acme/data');
    page.press('Redo');
    expect(page.find<HTMLInputElement>('main input')!.value).toBe('New');
  });

  it('says what was wrong in the files of a company', () => {
    go('#/beta/general');
    expect(page.find('main .notice')!.textContent).toContain('title');
    go('#/acme/general');
    expect(page.find('main .notice')).toBeNull();
  });

  // Not sent to the window, where Karma would take it for a reload of the tests.
  it('asks before the page is left with something that is not saved', () => {
    const asks = () => {
      const event = new Event('beforeunload', { cancelable: true });
      (page.form as unknown as { warnAboutChanges(event: Event): void }).warnAboutChanges(event);
      return event.defaultPrevented;
    };
    go('#/acme/general');
    expect(asks()).toBeFalse();
    change({ title: 'New' });
    go(HOME);
    expect(asks()).toBeTrue();
  });
});
