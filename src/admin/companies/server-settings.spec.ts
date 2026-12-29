import { NO_SERVER, parseServer } from './server-settings';

describe('parseServer', () => {
  let report: jasmine.Spy;
  beforeEach(() => (report = jasmine.createSpy()));

  it('takes a backend and a domain, and needs neither', () => {
    const server = { backend: 'http://10.0.0.5:8080/api', domain: 'wallboard.example.com' };
    expect(parseServer(server, report)).toEqual(server);
    expect(parseServer({}, report)).toEqual(NO_SERVER);
    expect(parseServer(NO_SERVER, report)).toEqual(NO_SERVER);
    expect(report).not.toHaveBeenCalled();
  });

  it('refuses what is something else, or would be another setting of nginx', () => {
    for (const wrong of [
      ...[{ backend: '/api' }, { backend: 'http://a; }' }, { backend: 5 }, { bakend: 'http://a' }],
      ...[{ domain: 'a.example; root /' }, { domain: 'https://a.example' }, { domain: 'a b' }],
    ]) {
      report.calls.reset();
      expect(parseServer(wrong, report)).toEqual(NO_SERVER);
      expect(report).withContext(JSON.stringify(wrong)).toHaveBeenCalledTimes(1);
    }
  });
});
