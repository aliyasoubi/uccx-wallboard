import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppConfig, DEFAULT_CONFIG } from '../../core/config/app-config';
import { APP_VERSION } from '../../core/version';
import { ReleaseService } from './release.service';
import { NO_SERVER } from './server';

describe('ReleaseService', () => {
  let service: ReleaseService;
  let http: HttpTestingController;
  const FILES = ['index.html', 'main-ABCDEFGH.js', 'assets/logo.svg', 'assets/release.json'];
  const PAGE = `<meta content="connect-src 'self' https://other.example;" />`;
  const FILE = '{ "title": "DotOne" }';
  const company = { name: 'dotone', server: NO_SERVER };
  const root = `wallboard-dotone-${APP_VERSION}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReleaseService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  const onAWebsite = async () => {
    const loading = service.load();
    http.expectOne('assets/release.json').flush({ files: FILES });
    await loading;
  };
  const encode = (text: string) => new TextEncoder().encode(text).buffer;
  const answer = (path: string, content = path) => http.expectOne(path).flush(encode(content));
  /** Nothing in the zip is compressed, so the text of a file is in it as it is. */
  const make = async (config: Partial<AppConfig> = {}, answerAll: () => void = () => undefined) => {
    const making = service.make(company, { ...DEFAULT_CONFIG, ...config }, FILE);
    answerAll();
    const { name, content } = await making;
    return { name, text: new TextDecoder().decode(content) };
  };
  const withLogo = (logo: string) => ({ brand: { ...DEFAULT_CONFIG.brand, logo } });

  it('packs the website again, with the settings and the policy of one company', async () => {
    await onAWebsite();
    const { name, text } = await make({ apiBaseUrl: 'https://api.example.com/v1' }, () => {
      answer('index.html', PAGE);
      answer('main-ABCDEFGH.js');
      answer('assets/logo.svg');
      answer('assets/release.json');
    });
    expect(name).toBe(`${root}.zip`);
    for (const path of [
      ...FILES.map((file) => `website/${file}`),
      ...['website/assets/config.json', 'website/assets/boards/dotone/config.json'],
      ...['nginx.conf', 'INSTALL.txt'],
    ]) {
      expect(text).withContext(path).toContain(`${root}/${path}`);
    }
    expect(text).toContain("connect-src 'self' https://api.example.com;");
    expect(text).not.toContain('other.example');
    expect(text.split(FILE).length - 1).toBe(2);
  });

  it('takes a logo along that is a file, and only from this website', async () => {
    await onAWebsite();
    const rest = () => {
      answer('index.html', PAGE);
      answer('main-ABCDEFGH.js');
      answer('assets/logo.svg');
      answer('assets/release.json');
    };
    const { text } = await make(withLogo('/assets/boards/dotone/logo.svg'), () => {
      rest();
      answer('assets/boards/dotone/logo.svg', '<svg />');
    });
    expect(text).toContain(`${root}/website/assets/boards/dotone/logo.svg`);

    const others = ['data:image/png;base64,AAAA', 'https://a.example/logo.svg', '../logo.svg'];
    for (const logo of [...others, '//a.example/logo.svg']) await make(withLogo(logo), rest);
  });

  it('gives no half a website', async () => {
    await onAWebsite();
    const making = make({}, () => {
      answer('index.html', PAGE);
      answer('assets/logo.svg');
      answer('assets/release.json');
      http.expectOne('main-ABCDEFGH.js').flush(null, { status: 404, statusText: 'Not Found' });
    });
    await expectAsync(making).toBeRejectedWithError('main-ABCDEFGH.js could not be read (404)');
  });

  // `npm start` answers with a page for everything that isn't there.
  it('makes the folder for companies/ where there is no finished website', async () => {
    const loading = service.load();
    http.expectOne('assets/release.json').error(new ProgressEvent('error'));
    await loading;
    expect(service.files()).toEqual([]);

    const { name, text } = await make();
    expect(name).toBe('dotone.zip');
    expect(text).toContain(`dotone/config.json${FILE}`);
    expect(text).not.toContain('server.json');

    const server = { ...NO_SERVER, backend: 'http://10.0.0.5/api' };
    const { content } = await service.make({ ...company, server }, DEFAULT_CONFIG, FILE);
    expect(new TextDecoder().decode(content)).toContain('"backend": "http://10.0.0.5/api"');
  });

  it('knows the server of a company where its folder is', async () => {
    const known = service.serverOf('dotone');
    http.expectOne('assets/boards/dotone/server.json').flush({ domain: 'a.example' });
    expect(await known).toEqual({ ...NO_SERVER, domain: 'a.example' });

    const unknown = service.serverOf('dotone');
    http.expectOne('assets/boards/dotone/server.json').error(new ProgressEvent('error'));
    expect(await unknown).toEqual(NO_SERVER);
  });
});
