import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Companies } from '../../companies/companies';
import { buildDraft, buildSaved } from '../../testing/companies';
import { showForm } from '../../testing/form';
import { ReleaseComponent } from './release.component';

describe('ReleaseComponent', () => {
  const backend = 'http://10.0.0.5/api';
  let release: jasmine.Spy;

  const show = (changes: Parameters<typeof buildDraft>[0] = {}) => {
    release = jasmine.createSpy().and.resolveTo('wallboard-acme-1.0.0.zip');
    TestBed.configureTestingModule({
      providers: [{ provide: Companies, useValue: { release, isBusy: signal(false) } }],
    });
    const company = buildDraft(changes);
    return { ...showForm(ReleaseComponent, { company }), company };
  };
  const { config, server } = buildSaved();
  const released = { version: '1.0.0', date: '2026-01-02T12:00:00Z', config, server };

  it('makes the release, and gives the file', async () => {
    const { company, find, press, settle, text } = show();
    press('Make release');
    expect(text()).toContain('takes a few seconds');
    await settle();
    expect(release).toHaveBeenCalledOnceWith(company);
    const link = find<HTMLAnchorElement>('a[download]')!;
    expect(link.getAttribute('href')).toBe('releases/wallboard-acme-1.0.0.zip');
    expect(text()).toContain('INSTALL.txt');
  });

  it('gives no file that is older than the settings', async () => {
    const { company, find, press, set, settle } = show();
    press('Make release');
    await settle();
    company.change({ title: 'New' });
    set({});
    expect(find('a[download]')).toBeNull();
  });

  it('gives no file when it could not be made', async () => {
    const { find, press, settle } = show();
    release.and.resolveTo('');
    press('Make release');
    await settle();
    expect(find('a[download]')).toBeNull();
  });

  it('says that it saves first, when there is something to save', () => {
    const { button, enter } = show();
    enter('[type="text"]', 'wallboard.example.com');
    expect(button('Make release')).toBeUndefined();
    expect(button('Save and make release')!.disabled).toBeFalse();
  });

  it('lists the mistakes, and makes no release until they are corrected', () => {
    const { all, button, company, set } = show({ server: { backend } });
    company.change({ title: 5 as never, pollIntervalMs: 1 });
    set({});
    const links = all<HTMLAnchorElement>('[aria-labelledby="mistakes"] a');
    expect(links.map((link) => [link.textContent, link.hash])).toEqual([
      ['Title', '#/acme/general'],
      ['Seconds between updates', '#/acme/data'],
    ]);
    expect(button('Save and make release')!.disabled).toBeTrue();
  });

  it('says so when the web server would not know the API', () => {
    const missing = 'address of the API is missing';
    expect(show().text()).toContain(missing);
    TestBed.resetTestingModule();
    expect(show({ server: { backend } }).text()).not.toContain(missing);
    TestBed.resetTestingModule();
    expect(show({ config: { apiBaseUrl: backend } }).text()).not.toContain(missing);
  });

  it('lists what is new since the last one', () => {
    const { all, company, set, text } = show({ released });
    expect(text()).toContain('Changes since 1.0.0');
    expect(text()).toContain('None.');
    company.change({ pollIntervalMs: 5000, board: { columns: [] } });
    set({});
    const rows = all('tbody tr').map((row) => [...row.children].map((c) => c.textContent!.trim()));
    expect(rows).toEqual([
      ['Seconds between updates', '3 → 5', 'Data source'],
      ['Layout', '', 'Layout'],
    ]);
  });
});
