import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, lastValueFrom, take, toArray } from 'rxjs';
import { provideConfig } from '../../../testing';
import { RESOURCES, Snapshot } from '../../resources/resources';
import { TREND_SPAN_MS } from '../../models';
import { SAMPLE_SIZE, SampleDataSource } from './sample-data-source';

// With the real sample files, so a mistake in one of them fails here.
describe('SampleDataSource', () => {
  const create = (size = '') => {
    TestBed.resetTestingModule().configureTestingModule({
      providers: [
        SampleDataSource,
        provideHttpClient(),
        provideConfig(),
        { provide: SAMPLE_SIZE, useValue: size },
      ],
    });
    return TestBed.inject(SampleDataSource);
  };
  const first = (count: number, size?: string): Promise<Snapshot[]> =>
    lastValueFrom(create(size).updates$.pipe(take(count), toArray()));

  it('says that its numbers are made up, and is live at once', async () => {
    const source = create();
    expect(source.isSample).toBeTrue();
    expect(await firstValueFrom(source.connectionState$)).toBe('live');
  });

  it('starts with an hour that is over, for the trends, and then the present', async () => {
    const snapshots = await first(61);
    const times = snapshots.map(({ fetchedAt }) => fetchedAt.getTime());
    expect(times.every((time, i) => i === 0 || time > times[i - 1])).toBeTrue();
    expect(times[60] - times[0]).toBeGreaterThan(0.95 * TREND_SPAN_MS);
    expect(Math.abs(times[60] - Date.now())).toBeLessThan(5000);
  });

  it('has something for everything that a board can show', async () => {
    const [{ data }] = await first(1);
    expect(Object.keys(data).sort()).toEqual(Object.keys(RESOURCES).sort());
    expect(Object.values(data)).not.toContain(null);
  });

  it('can be a large call center, in which everybody has a name', async () => {
    const [{ data }] = await first(1, 'large');
    const names = [...data.queues!, ...data.agents!].map(({ name }) => name);
    expect(names.length).toBe(9 + 28);
    expect(new Set(names).size).toBe(names.length);
    expect(names.every(Boolean)).toBeTrue();
    expect(new Set(data.agents!.map(({ id }) => id)).size).toBe(28);
  });
});
