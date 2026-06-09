import dotenv from 'dotenv';
import path from 'path';
import { defineConfig, devices } from '@playwright/test';
import fs from 'fs';

// Load .env file
dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

// ============================================
// SESSION MANAGEMENT CONFIGURATION
// ============================================
const SESSION_PATH = './auth-session.json';
const isGeneratingSession = process.env.GENERATE_SESSION === 'true';
const sessionExists = fs.existsSync(SESSION_PATH);

// Determine if we should use storage state
let storageState = undefined;
if (!isGeneratingSession && sessionExists) {
  console.log('♻️  Using existing authenticated session from:', SESSION_PATH);
  storageState = SESSION_PATH;
} else if (isGeneratingSession) {
  console.log('🔐 Session generation mode - will save session after manual 2FA');
  storageState = undefined;
} else if (!sessionExists && !isGeneratingSession) {
  console.log('⚠️  No session found! Run with: GENERATE_SESSION=true npm test');
  console.log('   Example: GENERATE_SESSION=true BASE_URL="https://your-site.com" npm test');
}

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  
  /* Run tests in files in parallel */
  fullyParallel: !isGeneratingSession, // Don't run parallel during session generation
  
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  
  /* Retry on CI only - don't retry session generation */
  retries: isGeneratingSession ? 0 : (process.env.CI ? 2 : 0),
  
  /* Opt out of parallel tests on CI or during session generation */
  workers: isGeneratingSession ? 1 : (process.env.CI ? 1 : undefined),
  
  /* Timeout for each test */
  timeout: isGeneratingSession ? 120000 : 60000, // 2 minutes for session generation (2FA), 1 min for others
  
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'test-results.json' }],
    ['list']
  ],
  
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    baseURL: process.env.BASE_URL || 'https://your-website.com',
    
    /* Session storage state - automatically loads authenticated session */
    storageState: storageState,
    
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
    
    /* Screenshot on failure */
    screenshot: 'only-on-failure',
    
    /* Video recording on failure in CI */
    video: process.env.CI ? 'retain-on-failure' : 'off',
    
    /* Action timeout */
    actionTimeout: 15000,
    
    /* Navigation timeout */
    navigationTimeout: 30000,
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { 
        ...devices['Desktop Chrome'],
        // Optional: Add custom args for better CI performance
        launchOptions: {
          args: process.env.CI ? [
            '--disable-dev-shm-usage',
            '--no-sandbox',
            '--disable-setuid-sandbox',
          ] : [],
        },
      },
    },
    
    // Only run other browsers in CI when not generating session
    ...(!isGeneratingSession && process.env.CROSS_BROWSER === 'true' ? [
      {
        name: 'firefox',
        use: { ...devices['Desktop Firefox'] },
      },
      {
        name: 'webkit',
        use: { ...devices['Desktop Safari'] },
      },
    ] : []),
    
    // Conditionally include mobile browsers
    ...(process.env.TEST_MOBILE === 'true' ? [
      {
        name: 'Mobile Chrome',
        use: { ...devices['Pixel 5'] },
      },
      {
        name: 'Mobile Safari',
        use: { ...devices['iPhone 12'] },
      },
    ] : []),
  ],

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
  
  /* Global setup for session management */
  globalSetup: './global-setup.ts',
  
  /* Global teardown for cleanup */
  globalTeardown: './global-teardown.ts',
});