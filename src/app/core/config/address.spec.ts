import {
  isApiAddress,
  isServerAddress,
  parseApiAddress,
  parsePath,
  serverOf,
  withoutSlash,
} from './address';

describe('addresses', () => {
  let report: jasmine.Spy;
  beforeEach(() => (report = jasmine.createSpy()));

  const SERVERS = [
    'https://api.example.com',
    'https://api.example.com/',
    'http://10.0.0.5:8080/api/v1/wallboard',
    'http://[fd00::5]:8080/api/',
  ];
  const PATHS = ['/api', '/api/v1/wallboard/', '/api/dot-one_2'];
  // In a security policy or in nginx.conf, some of these would start a setting of their own.
  const WRONG = [
    ...['', '/', '//example.com/api', 'api', 'api.example.com/api', 'ftp://example.com'],
    ...['https://', 'javascript:alert(1)', 'https://me:secret@example.com', '/api?x=1'],
    ...['/api; proxy_pass http://x', "/api'", '/api"', '/a b', '/api\n}', '/{$x}', '/a//b'],
    ...['https://a.example https://b.example', 'https://*', 'https://a.example;script-src'],
  ];

  it('can be on the server of the board, or on another one', () => {
    for (const address of [...SERVERS, ...PATHS]) {
      expect(isApiAddress(address)).withContext(address).toBeTrue();
      expect(parseApiAddress(` ${address} `, '/usual', report)).toBe(address);
    }
    for (const address of SERVERS) expect(isServerAddress(address)).toBeTrue();
    for (const address of PATHS) expect(isServerAddress(address)).toBeFalse();
    expect(report).not.toHaveBeenCalled();
  });

  it('have nothing in them but an address', () => {
    for (const address of WRONG) {
      expect(isApiAddress(address)).withContext(address).toBeFalse();
      expect(isServerAddress(address)).withContext(address).toBeFalse();
      expect(parseApiAddress(address, '/usual', report)).toBe('/usual');
    }
    expect(parseApiAddress(5, '/usual', report)).toBe('/usual');
    expect(report).toHaveBeenCalledTimes(WRONG.length + 1);
    expect(parseApiAddress(undefined, '/usual', report)).toBe('/usual');
    expect(report).toHaveBeenCalledTimes(WRONG.length + 1);
  });

  it('of a kind of data are paths, which can ask for something', () => {
    for (const path of ['/csqs', '/v2/queues/', '/csqs?team=1&all=true']) {
      expect(parsePath(path, '/usual', 'paths.queues', report)).toBe(path);
    }
    expect(report).not.toHaveBeenCalled();
    for (const path of ['csqs', 'https://example.com/csqs', '//example.com', '/a b', '', 5]) {
      expect(parsePath(path, '/usual', 'paths.queues', report)).toBe('/usual');
    }
    expect(report).toHaveBeenCalledTimes(6);
    expect(report.calls.first().args[0]).toContain('paths.queues has to be a path such as /usual');
  });

  it('say which server the board has to be allowed to ask', () => {
    expect(serverOf('https://api.example.com:8443/api')).toBe('https://api.example.com:8443');
    expect(serverOf('/api')).toBeUndefined();
  });

  it('can end in a slash or not', () => {
    expect([withoutSlash('/api/'), withoutSlash('/api')]).toEqual(['/api', '/api']);
  });
});
