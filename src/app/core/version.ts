import { version } from '../../../package.json';

/** Filled in by the build: '+dev' from angular.json, or what scripts/release.mjs says. */
declare const VERSION_SUFFIX: string;

// Which version of the board this is, such as 2.1.0. `npm version` raises it in package.json
// and it is written nowhere else.
//
// Anything but a build of the release's own tag says so: 2.1.0+dev, or 2.1.0+342e3bf for a
// release of another commit (scripts/version.mjs).
export const APP_VERSION = version + VERSION_SUFFIX;
