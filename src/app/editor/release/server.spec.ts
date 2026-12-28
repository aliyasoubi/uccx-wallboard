import { allowApis, installText, NO_SERVER, nginxConf, parseServer, Site } from './server';

const site = (name: string, apiBaseUrl: string, server = {}): Site => ({
  name,
  config: { apiBaseUrl },
  server: { ...NO_SERVER, ...server },
});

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

describe('allowApis', () => {
  const page = `<!-- connect-src --><meta content="img-src *; connect-src 'self'; base-uri 'self'" />`;
  const policy = (html: string) => html.match(/connect-src 'self'[^;]*/)![0];

  it('lets the board ask the servers of its APIs, and no others', () => {
    const sites = [
      site('a', 'https://a.example/api/v1'),
      site('b', 'https://a.example/api/v2'),
      site('c', 'http://10.0.0.5:8080/api'),
      site('d', '/api'),
    ];
    const allowed = allowApis(page, sites);
    expect(policy(allowed)).toBe("connect-src 'self' https://a.example http://10.0.0.5:8080");
    expect(allowed).toContain("; base-uri 'self'");
    // Made from the website of other companies, a release forgets their servers.
    expect(allowApis(allowed, [site('d', '/api')])).toBe(page);
  });

  it('fails for a page without a policy, which would not be protected', () => {
    expect(() => allowApis('<html></html>', [])).toThrowError(/no security policy/);
  });
});

describe('nginxConf', () => {
  const backend = 'http://10.0.0.5:8080/v1/';

  it('passes what the board asks its own server on to the backend', () => {
    const conf = nginxConf([site('a', '/api/a', { backend, domain: 'a.example' })]);
    expect(conf).toContain('server_name a.example;');
    expect(conf).toMatch(/location \/api\/a\/ \{\s+proxy_pass http:\/\/10\.0\.0\.5:8080\/v1\/;/);
    expect(conf).not.toContain('proxy_ssl_server_name');
    expect(conf.split('{').length).toBe(conf.split('}').length);
  });

  it('has nothing to pass on when the board asks the API itself', () => {
    const conf = nginxConf([site('a', 'https://a.example/api')]);
    expect(conf).not.toContain('location');
    expect(conf).toContain('server_name _;');
  });

  it('leaves a gap for a backend that nobody has named', () => {
    const conf = nginxConf([site('a', '/api')]);
    expect(conf).toContain('  #   proxy_pass http://ADDRESS-OF-THE-BACKEND/api/;');
  });

  it('serves several companies, each with its own backend', () => {
    const conf = nginxConf([
      site('a', '/api/a', { backend, domain: 'a.example' }),
      site('b', '/api/b', { backend: 'https://b.example', domain: 'b.example' }),
      site('c', '/api/a/'),
      site('d', '/api/a', { backend }),
    ]);
    expect(conf).toContain('server_name a.example b.example;');
    expect(conf.match(/location /g)!.length).toBe(2);
    expect(conf).toMatch(/proxy_pass https:\/\/b\.example\/;\s+proxy_ssl_server_name on;/);
  });

  // One of them would show the numbers of the other.
  it('refuses two backends behind one address', () => {
    const other = { backend: 'http://10.0.0.6/' };
    const sites = [site('a', '/api'), site('b', '/api', { backend }), site('c', '/api', other)];
    expect(() => nginxConf(sites)).toThrowError(/^b and c have the same apiBaseUrl \/api/);
  });
});

describe('installText', () => {
  it('says where the boards are, and what is still missing', () => {
    const text = installText([site('dotone', '/api')], '2.1.0', true);
    expect(text).toContain('Wallboard 2.1.0: dotone');
    expect(text).toContain('/?board=dotone, or just /');
    expect(text).toContain("nginx.conf doesn't know where the backend is");
    expect(text).toContain('remove its default site');
  });

  it('is shorter when there is nothing to fill in', () => {
    const server = { backend: 'http://10.0.0.5', domain: 'a.example' };
    const text = installText([site('a', '/a', server), site('b', 'https://b.example')], '2', false);
    expect(text).toContain('/?board=a\n  /?board=b\n');
    for (const not of ['or just /', "doesn't know", 'default site', 'assets/config.json']) {
      expect(text).not.toContain(not);
    }
  });
});
