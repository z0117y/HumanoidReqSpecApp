const { join } = require('path');

/**
 * Puppeteer configuration for cloud hosting (Render / Docker)
 * Keeps Chrome cached inside the project directory so it persists into the runtime container.
 * @type {import("puppeteer").Configuration}
 */
module.exports = {
  cacheDirectory: join(__dirname, 'backend', '.cache', 'puppeteer'),
};
