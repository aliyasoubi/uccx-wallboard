// Karma configuration file, see link for more information
// https://karma-runner.github.io/6.4/config/configuration-file.html

module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine', '@angular-devkit/build-angular'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
      require('karma-coverage'),
      require('@angular-devkit/build-angular/plugins/karma'),
    ],
    client: {
      jasmine: {
        // you can add configuration options for Jasmine here
        // the possible options are listed at https://jasmine.github.io/api/edge/Configuration.html
      },
      clearContext: false, // leave Jasmine Spec Runner output visible in browser
    },
    jasmineHtmlReporter: {
      suppressAll: true, // removes the duplicated traces
    },
    coverageReporter: {
      dir: require('path').join(__dirname, './coverage/cccx-dashboard'),
      subdir: '.',
      reporters: [{ type: 'html' }, { type: 'text-summary' }],
      // A floor against large untested additions, set below the real numbers
      // so that an ordinary change doesn't trip it.
      check: { global: { statements: 90, branches: 85, functions: 90, lines: 90 } },
    },
    reporters: ['progress', 'kjhtml'],
    // CI environments (and this dev sandbox) typically have no sandboxed
    // Chrome profile available — ChromeHeadlessCI adds the flags needed to
    // run under a root/containerized user. Use `npm test` for the normal
    // interactive `Chrome` launcher during local development.
    customLaunchers: {
      ChromeHeadlessCI: {
        base: 'ChromeHeadless',
        flags: ['--no-sandbox', '--disable-gpu'],
      },
    },
    browsers: ['Chrome'],
    restartOnFileChange: true,
  });
};
