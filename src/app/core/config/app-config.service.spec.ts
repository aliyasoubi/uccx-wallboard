import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { AppConfigService } from './app-config.service';
import { DEFAULT_BOARD } from './board';
import { DEFAULT_MODULE_SETTINGS } from './module-settings';
import { DEFAULT_STATUS_THRESHOLDS } from '../policies/status-thresholds.policy';

describe('AppConfigService', () => {
  let service: AppConfigService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AppConfigService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('exposes the fallback config, including default thresholds, before load() resolves', () => {
    expect(service.config().apiBaseUrl).toBe('assets/fixtures');
    expect(service.config().pollIntervalMs).toBe(3000);
    expect(service.config().thresholds).toEqual(DEFAULT_STATUS_THRESHOLDS);
  });

  it('loads and applies assets/config.json', async () => {
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    expect(req.request.method).toBe('GET');
    req.flush({ apiBaseUrl: 'https://cccx-bff.example.com/api', pollIntervalMs: 5000 });
    await loadPromise;

    expect(service.config().apiBaseUrl).toBe('https://cccx-bff.example.com/api');
    expect(service.config().pollIntervalMs).toBe(5000);
  });

  it('falls back to the default config (including default thresholds) if assets/config.json fails to load', async () => {
    spyOn(console, 'error');
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.error(new ProgressEvent('network error'));
    await loadPromise;

    expect(service.config()).toEqual({
      apiBaseUrl: 'assets/fixtures',
      pollIntervalMs: 3000,
      thresholds: DEFAULT_STATUS_THRESHOLDS,
      board: DEFAULT_BOARD,
      modules: DEFAULT_MODULE_SETTINGS,
    });
  });

  it('applies a fully-specified thresholds block from assets/config.json', async () => {
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({
      thresholds: {
        slaPercent: { warning: 90, critical: 70 },
      },
    });
    await loadPromise;

    expect(service.config().thresholds.slaPercent).toEqual({ warning: 90, critical: 70 });
  });

  // This is the important case: a config.json that only overrides ONE
  // threshold metric must not wipe out the defaults for every other
  // metric. A naive `{...FALLBACK_CONFIG, ...loaded}` shallow spread would
  // replace the entire `thresholds` object with just `{ slaPercent: ... }`,
  // silently dropping avgWaitSeconds/currentWaitSeconds/etc.
  it('merges a partial thresholds override with the defaults, one level deep, instead of replacing the whole block', async () => {
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({
      thresholds: {
        slaPercent: { warning: 90, critical: 70 },
      },
    });
    await loadPromise;

    const thresholds = service.config().thresholds;
    expect(thresholds.slaPercent).toEqual({ warning: 90, critical: 70 });
    // Everything else must still be the untouched default.
    expect(thresholds.avgWaitSeconds).toEqual(DEFAULT_STATUS_THRESHOLDS.avgWaitSeconds);
    expect(thresholds.currentWaitSeconds).toEqual(DEFAULT_STATUS_THRESHOLDS.currentWaitSeconds);
    expect(thresholds.abandonedRatio).toEqual(DEFAULT_STATUS_THRESHOLDS.abandonedRatio);
    expect(thresholds.avgTalkSeconds).toEqual(DEFAULT_STATUS_THRESHOLDS.avgTalkSeconds);
    expect(thresholds.callsWaiting).toEqual(DEFAULT_STATUS_THRESHOLDS.callsWaiting);
    expect(thresholds.notReadyRatio).toEqual(DEFAULT_STATUS_THRESHOLDS.notReadyRatio);
    expect(thresholds.fcrPercent).toEqual(DEFAULT_STATUS_THRESHOLDS.fcrPercent);
  });

  it('uses the full default thresholds block when assets/config.json omits thresholds entirely', async () => {
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({ apiBaseUrl: 'https://example.com/api' });
    await loadPromise;

    expect(service.config().thresholds).toEqual(DEFAULT_STATUS_THRESHOLDS);
  });

  // The bug a one-level merge has: {...DEFAULT.thresholds, ...loaded.thresholds}
  // merges per-metric (slaPercent, avgWaitSeconds, ...) but not per-side of a
  // metric's own {warning, critical} pair — so overriding only `warning`
  // replaces the whole pair and silently drops the default `critical`.
  it('merges warning/critical independently within a single metric, not as an all-or-nothing pair', async () => {
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({ thresholds: { slaPercent: { warning: 92 } } });
    await loadPromise;

    expect(service.config().thresholds.slaPercent).toEqual({
      warning: 92,
      critical: DEFAULT_STATUS_THRESHOLDS.slaPercent.critical,
    });
  });

  it('rejects a non-finite or negative pollIntervalMs and falls back to the default', async () => {
    spyOn(console, 'warn');
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({ pollIntervalMs: -50 });
    await loadPromise;

    expect(service.config().pollIntervalMs).toBe(3000);
  });

  it('rejects a pollIntervalMs below the minimum safe interval', async () => {
    spyOn(console, 'warn');
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    // A typo'd single digit — this must not be allowed to poll the BFF
    // hundreds of times more often than intended with zero feedback.
    req.flush({ pollIntervalMs: 3 });
    await loadPromise;

    expect(service.config().pollIntervalMs).toBe(3000);
  });

  it('rejects an empty apiBaseUrl and falls back to the default', async () => {
    spyOn(console, 'warn');
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({ apiBaseUrl: '' });
    await loadPromise;

    expect(service.config().apiBaseUrl).toBe('assets/fixtures');
  });

  it('rejects a NaN or negative threshold value and falls back to the default for that field only', async () => {
    spyOn(console, 'warn');
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({ thresholds: { avgWaitSeconds: { warning: NaN, critical: -10 } } });
    await loadPromise;

    expect(service.config().thresholds.avgWaitSeconds).toEqual(
      DEFAULT_STATUS_THRESHOLDS.avgWaitSeconds,
    );
  });

  it('accepts a valid pollIntervalMs at exactly the minimum boundary', async () => {
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({ pollIntervalMs: 500 });
    await loadPromise;

    expect(service.config().pollIntervalMs).toBe(500);
  });

  // Each side of a threshold pair can individually be a valid non-negative
  // number and still be wrong together: slaPercent is lower-is-worse, so
  // critical must be <= warning. {warning: 50, critical: 80} passes the
  // per-value check but silently inverts every green/yellow/red on the SLA
  // gauge if not caught.
  it('rejects a lower-is-worse threshold pair (slaPercent) ordered backwards', async () => {
    spyOn(console, 'warn');
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({ thresholds: { slaPercent: { warning: 50, critical: 80 } } });
    await loadPromise;

    expect(service.config().thresholds.slaPercent).toEqual(DEFAULT_STATUS_THRESHOLDS.slaPercent);
    expect(console.warn).toHaveBeenCalled();
  });

  it('rejects a higher-is-worse threshold pair (avgWaitSeconds) ordered backwards', async () => {
    spyOn(console, 'warn');
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({ thresholds: { avgWaitSeconds: { warning: 60, critical: 30 } } });
    await loadPromise;

    expect(service.config().thresholds.avgWaitSeconds).toEqual(
      DEFAULT_STATUS_THRESHOLDS.avgWaitSeconds,
    );
    expect(console.warn).toHaveBeenCalled();
  });

  it('accepts warning and critical set to the same value (no dead zone required)', async () => {
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({ thresholds: { avgWaitSeconds: { warning: 45, critical: 45 } } });
    await loadPromise;

    expect(service.config().thresholds.avgWaitSeconds).toEqual({ warning: 45, critical: 45 });
  });

  it('accepts a correctly-ordered custom pair for both metric directions', async () => {
    const loadPromise = service.load();
    const req = httpMock.expectOne('assets/config.json');
    req.flush({
      thresholds: {
        slaPercent: { warning: 90, critical: 70 }, // lower is worse: critical <= warning
        avgWaitSeconds: { warning: 20, critical: 40 }, // higher is worse: critical >= warning
      },
    });
    await loadPromise;

    expect(service.config().thresholds.slaPercent).toEqual({ warning: 90, critical: 70 });
    expect(service.config().thresholds.avgWaitSeconds).toEqual({ warning: 20, critical: 40 });
  });

  it('applies the configured board and module settings', async () => {
    const loadPromise = service.load();
    httpMock.expectOne('assets/config.json').flush({
      board: { columns: [{ width: 1, rows: ['sla'] }] },
      modules: { kpi: { fields: ['aht'] } },
    });
    await loadPromise;

    expect(service.config().board).toEqual({ columns: [{ width: 1, rows: [['sla']] }] });
    expect(service.config().modules.kpi.fields).toEqual(['aht']);
  });
});
