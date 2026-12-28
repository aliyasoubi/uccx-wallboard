import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_CONFIG } from './app-config';
import { AppConfigService, CHECK_INTERVAL_MS, CONFIG_TIMEOUT_MS } from './app-config.service';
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

  for (const file of [[], null, { board: { columns: [] } }, { board: { columns: [{}] } }]) {
    // With no settings at all, the default board came up under the company's address.
    it(`shows no numbers for a board with ${JSON.stringify(file)} in its file`, async () => {
      const error = spyOn(console, 'error');
      create('dotone');
      const loading = service.load();
      httpMock.expectOne('assets/boards/dotone/config.json').flush(file);
      await loading;
      expect(service.config().title).toContain('"dotone" could not be loaded');
      expect(service.config().board.columns).toEqual([]);
      expect(error).toHaveBeenCalled();
    });
  }

  it('asks for no file under a name that no board can have', async () => {
    spyOn(console, 'error');
    create('dot.one');
    await service.load();
    httpMock.expectNone(() => true);
    expect(service.config().title).toContain('"dot.one" could not be loaded');
    expect(service.config().board.columns).toEqual([]);
  });

  // Of two, the older one could arrive last and bring back the settings of before.
  it('makes only one request at a time', async () => {
    const first = service.load();
    const second = service.load();
    httpMock.expectOne('assets/config.json').flush({ title: 'Morning' });
    await Promise.all([first, second]);
    expect(service.config().title).toBe('Morning');

    const third = service.load();
    httpMock.expectOne('assets/config.json').flush({ title: 'Evening' });
    await third;
    expect(service.config().title).toBe('Evening');
  });

  // The page starts after this, so without an end it would stay empty forever.
  it('does not wait forever for the server', async () => {
    const error = spyOn(console, 'error');
    jasmine.clock().install();
    try {
      const loading = service.load();
      const request = httpMock.expectOne('assets/config.json');
      jasmine.clock().tick(CONFIG_TIMEOUT_MS);
      await loading;
      expect(request.cancelled).toBeTrue();
      expect(service.config()).toEqual(DEFAULT_CONFIG);
      expect(error).toHaveBeenCalled();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('asks the server for the latest file, and not the browser for its copy', () => {
    void service.load();
    const { request } = httpMock.expectOne('assets/config.json');
    expect(request.cache).toBe('no-cache');
  });

  describe('while the board runs', () => {
    let untilNext = CHECK_INTERVAL_MS;
    const nextMinute = async (answer: object | 'offline' | 'hangs') => {
      jasmine.clock().tick(untilNext);
      untilNext = CHECK_INTERVAL_MS;
      const request = httpMock.expectOne('assets/config.json');
      if (answer === 'offline') request.error(new ProgressEvent('network error'));
      else if (answer === 'hangs') {
        jasmine.clock().tick(CONFIG_TIMEOUT_MS);
        untilNext -= CONFIG_TIMEOUT_MS;
      } else request.flush(answer);
      await service.load(); // the same one, which is still busy with the answer
    };

    beforeEach(async () => {
      untilNext = CHECK_INTERVAL_MS;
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

    for (const answer of ['hangs', [], { board: { columns: [] } }] as const) {
      it(`does the same for a file that is no use: ${JSON.stringify(answer)}`, async () => {
        const error = spyOn(console, 'error');
        const before = service.config();
        await nextMinute(answer);
        expect(service.config()).toBe(before);
        expect(error).toHaveBeenCalled();
        await nextMinute({ title: 'Evening' });
        expect(service.config().title).toBe('Evening');
      });
    }
  });

  it('previews other settings, but keeps getting the data from the same place', () => {
    service.preview({
      ...DEFAULT_CONFIG,
      title: 'Draft',
      apiBaseUrl: '/other',
      paths: { ...DEFAULT_CONFIG.paths, agents: '/other' },
      pollIntervalMs: 1,
      requestTimeoutMs: 1,
      missedPollsBeforeStale: 1,
    });
    expect(service.config()).toEqual({ ...DEFAULT_CONFIG, title: 'Draft' });
  });
});
