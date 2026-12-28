import { signal } from '@angular/core';
import { loadableImage } from './loadable-image';

describe('loadableImage', () => {
  it('has no address after it failed, until there is another picture', () => {
    const source = signal<string | null>('a.png');
    const image = loadableImage(source);
    expect(image.url()).toBe('a.png');
    image.fail();
    expect(image.url()).toBeNull();
    source.set('b.png');
    expect(image.url()).toBe('b.png');
  });

  it('has none without a picture', () => {
    expect(loadableImage(signal(null)).url()).toBeNull();
    expect(loadableImage(signal('')).url()).toBeNull();
  });
});
