import config from '../../playwright.config';
export default {
  ...config,
  testDir: '.',
  testMatch: '**/energy.spec.js',
  webServer: [],
  respectGitIgnore: false,
  outputDir: '../../../build/ground/landfall/energy-checks',
};
