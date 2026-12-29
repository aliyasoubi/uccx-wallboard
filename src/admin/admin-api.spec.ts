import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminApi } from './admin-api';

describe('AdminApi', () => {
  let api: AdminApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(AdminApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  // As scripts/admin/server.mjs answers them.
  it('asks for each thing at its address', async () => {
    const settings = { config: {}, server: {} };
    const requests: [Promise<unknown>, string, string][] = [
      [api.load(), 'GET', 'api/companies'],
      [api.save('acme', { ...settings, revision: '1' }), 'PUT', 'api/companies/acme'],
      [api.add('beta', { config: {} }), 'POST', 'api/companies/beta'],
      [api.remove('acme'), 'DELETE', 'api/companies/acme'],
      [api.release('acme'), 'POST', 'api/companies/acme/release'],
      [api.preview('acme', {}), 'PUT', 'api/preview/acme'],
      [api.ask({ ...settings, wanted: ['queues'] }), 'POST', 'api/connection'],
    ];
    for (const [answer, method, url] of requests) {
      http.expectOne({ method, url }).flush({ answer: url });
      expect(await answer).toEqual({ answer: url });
    }
  });

  it('says what went wrong in a sentence', async () => {
    const failure = () =>
      api.remove('acme').then(
        () => '',
        (error: Error) => error.message,
      );
    const request = () => http.expectOne('api/companies/acme');
    const refused = { status: 409, statusText: 'Conflict' };

    let said = failure();
    request().flush({ error: 'It was changed' }, refused);
    expect(await said).toBe('It was changed');

    said = failure();
    request().flush(null, refused);
    expect(await said).toContain('409');

    said = failure();
    request().error(new ProgressEvent('error'));
    expect(await said).toContain('npm run admin');
  });
});
