import { ResourceKey, RESOURCES } from '../../../app/core/resources/resources';
import { findingOf } from './findings';

describe('findingOf', () => {
  const key = 'callTotals';
  const url = 'https://api.example/x';

  it('is fine with the sample answers, and has what a board makes of them', async () => {
    for (const [name, { fixture }] of Object.entries(RESOURCES)) {
      const body = await (await fetch(`/assets/fixtures/${fixture}`)).json();
      const finding = findingOf({ key: name as ResourceKey, url, status: 200, body });
      expect([name, finding.isFine]).toEqual([name, true]);
      expect(finding.data![name as ResourceKey]).toBeDefined();
    }
  });

  it('says why there is nothing to look at', () => {
    expect(findingOf({ key, url, status: 401 }).text).toBe('Answers with 401');
    expect(findingOf({ key, url, problem: 'No answer' }).text).toBe('No answer');
    const closed = findingOf({ key, url, status: 200, body: {}, isOpen: false });
    expect([closed.isFine, closed.text.includes('CORS')]).toEqual([false, true]);
  });

  it('says in plain words where an answer has another format', () => {
    for (const body of [null, {}, [], 'text', 5]) {
      const { isFine, text } = findingOf({ key, url, status: 200, body });
      expect(isFine).withContext(JSON.stringify(body)).toBeFalse();
      expect(text).toContain('Has another format');
      expect(text).not.toMatch(/undefined|null \(|Cannot read/);
    }
  });

  it('names the numbers that a board would show as a dash', () => {
    const finding = findingOf({
      key: 'serviceMetrics',
      url,
      status: 200,
      body: { sla: 90, csat: 4 },
    });
    expect(finding.isFine).toBeTrue();
    expect(finding.text).toBe('OK, but nothing for FCR');
  });
});
