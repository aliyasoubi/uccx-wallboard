import packageFile from '../../../package.json';
import { APP_VERSION } from './version';

describe('APP_VERSION', () => {
  it('is the one in package.json, marked as no release', () => {
    expect(APP_VERSION).toBe(`${packageFile.version}+dev`);
  });
});
