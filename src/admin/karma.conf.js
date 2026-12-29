const path = require('path');
const wallboard = require('../../karma.conf.js');

// The same as for the wallboard, with its own report on how much is tested.
module.exports = function (config) {
  wallboard(config);
  config.coverageReporter.dir = path.join(__dirname, '../../coverage/admin');
};
