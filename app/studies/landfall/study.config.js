import config from '../../playwright.config';
export default {
  ...config,
  testDir: '.',
  testMatch: '**/landfall.spec.js',
  webServer: [],
  respectGitIgnore: false,
  outputDir: '../../../build/ground/landfall/checks',
};
