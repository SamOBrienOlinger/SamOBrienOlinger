const { defineConfig } = require('@playwright/test');
const { baseURL, port, useExistingServer } = require('./tests/test-environment.cjs');

// The mobile profiles retain the original regression suite. Desktop projects
// exercise the main journeys, semantics, case studies and keyboard controls.
const desktopTests = /(?:desktop|quality|carousel|certificate|credentials-venn|focus-reveal|animation-stability|header-navigation|clipboard)\.spec\.js/;
// An explicitly supplied system Chromium supports local review where browser
// downloads are unavailable. CI uses Playwright's pinned browser by default.
const chromiumLaunch = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
  : {};

module.exports = defineConfig({
  testDir: './tests',
  timeout: 30000,
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 2 : 3,
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'line',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  // Reuse the managed preview when TEST_BASE_URL is supplied. No second
  // listener is started in that mode, including for an address with a subpath.
  webServer: useExistingServer ? undefined : {
    command: `python3 scripts/dev-server.py --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI
  },
  projects: [
    {
      name: 'Android Chrome 360',
      use: {
        browserName: 'chromium',
        launchOptions: chromiumLaunch,
        viewport: { width: 360, height: 800 },
        isMobile: true,
        hasTouch: true
      }
    },
    {
      name: 'Android Chrome 412',
      use: {
        browserName: 'chromium',
        launchOptions: chromiumLaunch,
        viewport: { width: 412, height: 915 },
        isMobile: true,
        hasTouch: true
      }
    },
    {
      name: 'iOS WebKit 375',
      use: {
        browserName: 'webkit',
        viewport: { width: 375, height: 667 },
        isMobile: true,
        hasTouch: true
      }
    },
    {
      name: 'iOS WebKit 393',
      use: {
        browserName: 'webkit',
        viewport: { width: 393, height: 852 },
        isMobile: true,
        hasTouch: true
      }
    },
    {
      name: 'Desktop Chrome',
      testMatch: desktopTests,
      use: { browserName: 'chromium', launchOptions: chromiumLaunch, viewport: { width: 1440, height: 1000 } }
    },
    {
      name: 'Desktop Firefox',
      testMatch: desktopTests,
      use: {
        browserName: 'firefox',
        viewport: { width: 1440, height: 1000 },
        // Firefox 159 emitted signal 11 and frameSnapshotStreamer timeouts in
        // CI. Retain action traces/screenshots without DOM snapshot streaming.
        trace: { mode: 'retain-on-failure', snapshots: false, screenshots: true, sources: true }
      }
    },
    {
      name: 'Desktop WebKit',
      testMatch: desktopTests,
      use: { browserName: 'webkit', viewport: { width: 1440, height: 1000 } }
    }
  ]
});
