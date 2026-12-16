import config from '../../playwright.config';
import { DATA_URL, FIXTURE_DATA_PORT } from '../../e2e/servers';
// Reuse the locked data port with the full bake to check zoom levels beyond the fixture.
export default {
  ...config,
  testDir: '.',
  testMatch: '**/release.spec.js',
  webServer: [
    { ...config.webServer[0], cwd: process.cwd() },
    {
      cwd: process.cwd(),
      command: 'node scripts/dataServer.ts --profile global --port ' + FIXTURE_DATA_PORT,
      url: DATA_URL.fixture + '/release.json',
      reuseExistingServer: false,
    },
  ],
  outputDir: '../../../build/review/release-checks',
};
