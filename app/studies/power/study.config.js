import config from '../../playwright.config';
export default {
  ...config,
  testDir: '.',
  testMatch: '**/power.spec.js',
  webServer: [],
  respectGitIgnore: false,
  outputDir: '../../../build/ground/landfall/power-checks',
};
