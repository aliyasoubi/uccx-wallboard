import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dockerCompose, installText, nginxConf } from './web-server.mjs';

const backend = 'http://10.0.0.5:8080/v1/';
const site = (apiBaseUrl, server = {}) => ({
  name: 'DotOne',
  config: { apiBaseUrl },
  server: { backend: '', domain: '', ...server },
});

test('nginx passes what the board asks its own server on to the backend', () => {
  const conf = nginxConf(site('/api/a', { backend, domain: 'a.example' }));
  assert.match(conf, /server_name a\.example;/);
  assert.match(conf, /location \/api\/a\/ \{\s+proxy_pass http:\/\/10\.0\.0\.5:8080\/v1\/;/);
  assert.doesNotMatch(conf, /proxy_ssl_server_name/);
  assert.equal(conf.split('{').length, conf.split('}').length);

  const secure = nginxConf(site('/api/', { backend: 'https://b.example' }));
  assert.match(secure, /proxy_pass https:\/\/b\.example\/;\s+proxy_ssl_server_name on;/);
});

test('nginx has nothing to pass on when the board asks the API itself', () => {
  const conf = nginxConf(site('https://a.example/api'));
  assert.doesNotMatch(conf, /location/);
  assert.match(conf, /server_name _;/);
});

test('nginx has a gap for a backend that nobody has named', () => {
  assert.match(
    nginxConf(site('/api')),
    / {2}# {3}proxy_pass http:\/\/ADDRESS-OF-THE-BACKEND\/api\/;/,
  );
});

test('Docker gets a name that it allows, the same for every release', () => {
  assert.match(dockerCompose(site('/api')), /^name: wallboard-dotone\n/);
});

test('INSTALL.txt says what is still missing, and nothing about it otherwise', () => {
  const text = installText(site('/api'), '2.1.0');
  assert.match(text, /^Wallboard 2\.1\.0\n/);
  assert.match(text, /doesn't know where the backend is/);
  assert.match(text, /remove its default site/);

  const complete = [
    site('/api', { backend, domain: 'a.example' }),
    site('https://b.example', { domain: 'b' }),
  ];
  for (const one of complete) {
    assert.doesNotMatch(installText(one, '2'), /doesn't know|default site/);
  }
});
