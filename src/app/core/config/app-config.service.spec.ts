import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_CONFIG } from './app-config';
import { AppConfigService } from './app-config.service';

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
});
