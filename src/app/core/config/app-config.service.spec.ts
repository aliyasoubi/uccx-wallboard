import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_CONFIG } from './app-config';
import { AppConfigService, CHECK_INTERVAL_MS } from './app-config.service';
import { BOARD_NAME } from './board-name';

describe('AppConfigService', () => {
  let service: AppConfigService;
  let httpMock: HttpTestingController;

  const create = (boardName = '') => {
    TestBed.resetTestingModule().configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BOARD_NAME, useValue: boardName },
      ],
    });
    service = TestBed.inject(AppConfigService);
    httpMock = TestBed.inject(HttpTestingController);
  };
  beforeEach(() => create());

  afterEach(() => httpMock.verify());

  it('has the default settings until the file is loaded', () => {
    expect(service.config()).toEqual(DEFAULT_CONFIG);
  });

  it('applies assets/config.json, and says in the console what is wrong with it', async () => {
    const warn = spyOn(console, 'warn');
    const loading = service.load();
    httpMock.expectOne('assets/config.json').flush({ title: 'Our Wallboard', pollIntervalMs: 3 });
    await loading;

    expect(service.config()).toEqual({ ...DEFAULT_CONFIG, title: 'Our Wallboard' });
    expect(warn).toHaveBeenCalledOnceWith(jasmine.stringContaining('pollIntervalMs'));
  });

  it('keeps the default settings when the file cannot be loaded', async () => {
    const error = spyOn(console, 'error');
    const loading = service.load();
    httpMock.expectOne('assets/config.json').error(new ProgressEvent('network error'));
    await loading;

    expect(service.config()).toEqual(DEFAULT_CONFIG);
    expect(error).toHaveBeenCalled();
  });

  it('reads the file of the board that is named in the address', async () => {
    create('dotone');
    const loading = service.load();
    httpMock.expectOne('assets/boards/dotone/config.json').flush({ title: 'DotOne' });
    await loading;
    expect(service.config().title).toBe('DotOne');
  });

  // The default board would show numbers, and nobody would see that they are not theirs.
  it('shows no numbers under a name that does not exist, and says so', async () => {
    spyOn(console, 'error');
    create('dotnoe');
    const loading = service.load();
    httpMock
      .expectOne('assets/boards/dotnoe/config.json')
      .flush('', { status: 404, statusText: 'Not Found' });
    await loading;
    expect(service.config().title).toContain('"dotnoe" could not be loaded');
    expect(service.config().board.columns).toEqual([]);
    expect(service.config().attention).toBeFalse();
  });

  it('asks the server for the latest file, and not the browser for its copy', () => {
    void service.load();
    const { request } = httpMock.expectOne('assets/config.json');
    expect(request.cache).toBe('no-cache');
  });

  describe('while the board runs', () => {
    const nextMinute = async (answer: object | 'offline') => {
      jasmine.clock().tick(CHECK_INTERVAL_MS);
      const request = httpMock.expectOne('assets/config.json');
      if (answer === 'offline') request.error(new ProgressEvent('network error'));
      else request.flush(answer);
      await Promise.resolve(); // load() goes on after the answer
      await Promise.resolve();
    };

    beforeEach(async () => {
      jasmine.clock().install();
      const loading = service.load();
      httpMock.expectOne('assets/config.json').flush({ title: 'Morning' });
      await loading;
      service.keepUpToDate();
    });
    afterEach(() => {
      TestBed.resetTestingModule();
      jasmine.clock().uninstall();
    });

    it('takes over a change within a minute, without a refresh', async () => {
      await nextMinute({ title: 'Evening' });
      expect(service.config().title).toBe('Evening');
    });

    it('leaves the board alone when nothing changed', async () => {
      const before = service.config();
      await nextMinute({ title: 'Morning' });
      expect(service.config()).toBe(before);
    });

    it('keeps the last settings while the server is down, and goes on after that', async () => {
      const error = spyOn(console, 'error');
      const before = service.config();
      await nextMinute('offline');
      expect(service.config()).toBe(before);
      expect(error).toHaveBeenCalled();
      await nextMinute({ title: 'Evening' });
      expect(service.config().title).toBe('Evening');
    });
  });

  it('previews other settings, but keeps getting the data from the same place', () => {
    const { apiBaseUrl, pollIntervalMs } = DEFAULT_CONFIG;
    service.preview({ ...DEFAULT_CONFIG, title: 'Draft', apiBaseUrl: '/other', pollIntervalMs: 1 });
    expect(service.config()).toEqual({
      ...DEFAULT_CONFIG,
      title: 'Draft',
      apiBaseUrl,
      pollIntervalMs,
    });
  });
});
