// Karma configuration file, see link for more information
// https://karma-runner.github.io/6.4/config/configuration-file.html

module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
      require('karma-coverage'),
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
    // The stylesheet asks for its fonts below /base, where the builder doesn't serve them.
    // Without them, specs that measure text would measure another font.
    proxies: { '/base/media/': '/media/' },
    reporters: ['progress', 'kjhtml'],
    // CI environments (and this dev sandbox) typically have no sandboxed
    // Chrome profile available — ChromeHeadlessCI adds the flags needed to
    // run under a root/containerized user. Use `npm test` for the normal
    // interactive `Chrome` launcher during local development.
    customLaunchers: {
      ChromeHeadlessCI: {
        base: 'ChromeHeadless',
        // As large as a wall, or the styles for phones would be the ones that are tested.
        flags: ['--no-sandbox', '--disable-gpu', '--window-size=1920,1080'],
      },
    },
    browsers: ['Chrome'],
    restartOnFileChange: true,
  });
};
