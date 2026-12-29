import { TestBed } from '@angular/core/testing';
import { DEFAULT_CONFIG } from '../../app/core/config/app-config';
import { AdminApi } from '../admin-api';
import { HOME, Navigation } from '../navigation';
import { buildSaved } from '../testing/companies';
import { Companies } from './companies';

describe('Companies', () => {
  let api: jasmine.SpyObj<AdminApi>;
  let companies: Companies;
  let navigation: Navigation;
  const get = (name: string) => companies.all()!.find((company) => company.name === name)!;

  beforeEach(async () => {
    location.hash = HOME;
    api = jasmine.createSpyObj<AdminApi>('AdminApi', ['load', 'save', 'add', 'remove', 'release']);
    const beta = buildSaved({
      name: 'beta',
      config: {
        ...{ title: 'Beta', apiBaseUrl: 'https://beta.example/api', pollIntervalMs: 5000 },
        brand: { ...DEFAULT_CONFIG.brand, logo: 'assets/boards/beta/logo.svg' },
      },
    });
    api.load.and.resolveTo({ version: '1.2.3', companies: [buildSaved(), beta] });
    TestBed.configureTestingModule({ providers: [{ provide: AdminApi, useValue: api }] });
    companies = TestBed.inject(Companies);
    navigation = TestBed.inject(Navigation);
    await companies.load();
  });
  afterEach(() => (location.hash = ''));

  it('loads them all, and knows which one is open', () => {
    expect(companies.all()!.map(({ name }) => name)).toEqual(['acme', 'beta']);
    expect([companies.version(), companies.current()]).toEqual(['1.2.3', undefined]);
    navigation.go('#/beta/data');
    expect(companies.current()).toBe(get('beta'));
    navigation.go('#/gone/data');
    expect(companies.current()).toBeUndefined();
  });

  it('saves what is in the draft, and what it was made of', async () => {
    const acme = get('acme');
    acme.change({ title: 'New' });
    expect(companies.isChanged()).toBeTrue();
    const files = acme.files();
    api.save.and.resolveTo(buildSaved({ config: { title: 'New' }, revision: '2' }));
    await companies.save(acme);
    expect(api.save).toHaveBeenCalledOnceWith('acme', { ...files, revision: '1' });
    expect([companies.isChanged(), acme.revision()]).toEqual([false, '2']);
  });

  it('says why something failed, until another page is open', async () => {
    get('acme').change({ title: 'New' });
    api.save.and.rejectWith(new Error('No room'));
    await companies.save(get('acme'));
    expect([companies.failure(), companies.isBusy()]).toEqual(['No room', false]);
    expect(get('acme').isChanged()).toBeTrue();
    navigation.go('#/acme/data');
    expect(companies.failure()).toBe('');
  });

  it('does one thing at a time', async () => {
    api.save.and.resolveTo(buildSaved());
    const saved = companies.save(get('acme'));
    await companies.save(get('acme'));
    expect(api.save).toHaveBeenCalledTimes(1);
    await saved;
  });

  it('saves before it makes a release', async () => {
    const acme = get('acme');
    const saved = buildSaved({ config: { title: 'New' } });
    api.save.and.resolveTo(saved);
    api.release.and.resolveTo({ file: 'acme.zip', company: saved });
    acme.change({ title: 'New' });
    expect(await companies.release(acme)).toBe('acme.zip');
    expect(api.save).toHaveBeenCalledBefore(api.release);
    await companies.release(acme);
    expect(api.save).toHaveBeenCalledTimes(1);
  });

  it('makes no release of what could not be saved', async () => {
    get('acme').change({ title: 'New' });
    api.save.and.rejectWith(new Error('No room'));
    expect(await companies.release(get('acme'))).toBe('');
    expect(api.release).not.toHaveBeenCalled();
  });

  it('adds a company, and opens it', async () => {
    api.add.and.resolveTo(buildSaved({ name: 'aaa' }));
    await companies.add('aaa');
    const [name, { config, from }] = api.add.calls.first().args;
    expect([name, from]).toEqual(['aaa', undefined]);
    expect(config).toEqual(jasmine.objectContaining({ title: 'aaa' }));
    expect(companies.all()!.map((company) => company.name)).toEqual(['aaa', 'acme', 'beta']);
    expect(companies.current()).toBe(get('aaa'));
  });

  // With the API of the other one, its numbers would be on this company's wall.
  it('adds one like another one, with its own logo and without its API', async () => {
    api.add.and.resolveTo(buildSaved({ name: 'gamma' }));
    await companies.add('gamma', get('beta'));
    const [, { config, from }] = api.add.calls.first().args;
    expect(from).toBe('beta');
    expect(config).toEqual(
      jasmine.objectContaining({
        ...{ title: 'gamma', pollIntervalMs: 5000, apiBaseUrl: DEFAULT_CONFIG.apiBaseUrl },
        brand: { logo: 'assets/boards/gamma/logo.svg' },
      }),
    );
  });

  it('removes one, and goes back to the list', async () => {
    api.remove.and.resolveTo({});
    navigation.go('#/acme/general');
    await companies.remove(get('acme'));
    expect(companies.all()!.map(({ name }) => name)).toEqual(['beta']);
    expect(location.hash).toBe(HOME);
  });
});
