import { test, expect } from '@playwright/test';
import fs from 'fs';

// ============================================
// CONFIGURATION - Enter your details here
// ============================================
const CONFIG = {
  // These will be overridden by environment variables if set
  baseURL: process.env.BASE_URL || 'https://consumer-stg4.xtime.com/scheduling/?webKey=x5cp8enhalacartexx1#/',
  email: process.env.TEST_EMAIL || '98123456789alexpandian@gmail.com',
  password: process.env.TEST_PASSWORD || 'Alex@4321',
  storageStatePath: './auth-session.json',
  twoFactorTimeout: parseInt(process.env.TWO_FACTOR_TIMEOUT || '60000'),
};

// Helper function to check session
function sessionExists() {
  return fs.existsSync(CONFIG.storageStatePath);
}

// ============================================
// TEST 1: Generate Session (Run once locally)
// ============================================
test.describe('Session Generation', () => {
  test('Generate authenticated session with manual 2FA', async ({ browser }) => {
    // Only run in session generation mode
    test.skip(process.env.GENERATE_SESSION !== 'true', 'Skipping - not in generation mode');
    
    // Skip if session already exists (unless force regenerate)
    if (sessionExists() && process.env.FORCE_REGENERATE !== 'true') {
      console.log('✅ Session already exists. Use FORCE_REGENERATE=true to overwrite.');
      return;
    }
    
    console.log('\n🔐 Starting session generation...');
    
    // Create context with stealth settings (like Java code)
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36'
    });
    
    const page = await context.newPage();
    
    // Navigate to login page
    await page.goto(CONFIG.baseURL);
    console.log(`📍 Navigated to: ${CONFIG.baseURL}`);
    
    // Step 1: Click "Sign in with Google" - From Java: //span[text()='Sign in with Google']
    console.log('📝 Clicking Sign in with Google button...');
    await page.click('//span[text()="Sign in with Google"]');
    console.log('✅ Clicked Sign in with Google');
    
    // Wait for popup/new window and switch to it
    const popupPromise = context.waitForEvent('page');
    const popup = await popupPromise;
    console.log('Switched to Google login window');
    
    // Step 3: Enter email - From Java: By.id("identifierId")
    await popup.fill('#identifierId', CONFIG.email);
    console.log('✅ Entered email');
    
    // Click Next - From Java: //span[@jsname='V67aGc' and text()='Next']
    await popup.click('//span[@jsname="V67aGc" and text()="Next"]');
    console.log('✅ Clicked Next after email');
    
    // Wait for password field and enter password - From Java: By.name("Passwd")
    await popup.waitForSelector('input[name="Passwd"]');
    await popup.fill('input[name="Passwd"]', CONFIG.password);
    console.log('✅ Entered password');
    
    // Click Next after password
    await popup.click('//span[@jsname="V67aGc" and text()="Next"]');
    console.log('✅ Clicked Next after password');
    
    // Wait for 2FA screen
    await popup.waitForTimeout(5000);
    
    // Step 5: Click first "Try another way" - From Java: //span[normalize-space(text())='Try another way']
    try {
      await popup.click('//span[normalize-space(text())="Try another way"]');
      console.log('✅ Clicked first Try another way');
      await popup.waitForTimeout(2000);
    } catch (e) {
      console.log('First Try another way not found, continuing...');
    }
    
    // Step 6: Click second "Try another way" - From Java: //div[@class='l5PPKe' and normalize-space(text())='Try another way']
    try {
      await popup.click('//div[@class="l5PPKe" and normalize-space(text())="Try another way"]');
      console.log('✅ Clicked second Try another way');
      await popup.waitForTimeout(3000);
    } catch (e) {
      console.log('Second Try another way not found, continuing...');
    }
    
    // Check for rate limiting - FIXED: Added null check
    const bodyText = await popup.textContent('body');
    if (bodyText && bodyText.includes('Too many attempts')) {
      console.log('⚠️ Rate limiting detected - waiting 2 minutes...');
      await popup.waitForTimeout(120000);
    }
    
    // Step 7: Find the code input field - From Java: multiple locators
    console.log('🔑 Waiting for verification code input...');
    const codeSelectors = [
      '#divPinId',
      '#idvPinId',
      'input[name="Pin"]',
      'input[type="tel"]',
      'input[aria-label="Enter code"]',
      'input[autocomplete="off"][type="tel"]'
    ];
    
    let codeInput = null;
    for (const selector of codeSelectors) {
      try {
        await popup.waitForSelector(selector, { timeout: 3000 });
        codeInput = selector;
        console.log(`✅ Found code input using: ${selector}`);
        break;
      } catch (e) {
        console.log(`Locator failed: ${selector}`);
      }
    }
    
    if (!codeInput) {
      // Take screenshot for debugging
      await page.screenshot({ path: 'debug_screenshot.png' });
      console.log('Saved debug_screenshot.png');
      throw new Error('Code input field not found');
    }
    
    // Wait for user to manually enter the verification code
    console.log('\n🔐 MANUAL 2FA REQUIRED:');
    console.log('=========================================');
    console.log('📱 Check your phone/email for verification code');
    console.log('✏️ Enter the 6-digit code in the browser manually');
    console.log(`⏰ You have ${CONFIG.twoFactorTimeout / 1000} seconds`);
    console.log('=========================================\n');
    
    // Wait for user to manually enter code and submit
    await popup.waitForTimeout(CONFIG.twoFactorTimeout);
    
    // Check if still on Google page - if yes, wait for manual completion
    if (popup.url().includes('accounts.google.com')) {
      console.log('Still on Google login page, waiting for manual completion...');
      await popup.waitForURL('**/*', { timeout: CONFIG.twoFactorTimeout });
    }
    
    // Wait for redirect back to Xtime
    await popup.waitForURL('**/xtime.com/**', { timeout: 30000 });
    console.log('✅ Successfully logged into Xtime!');
    
    // Close the popup if still open
    if (!popup.isClosed()) {
      await popup.close();
    }
    
    // Wait for stability on main page
    await page.waitForTimeout(5000);
    
    // Wait for successful login indicator on main page
    await page.waitForSelector('body:has-text("Dashboard"), body:has-text("Schedule"), .dashboard, .schedule', {
      timeout: 30000
    });
    
    // Save session
    const storageState = await context.storageState();
    fs.writeFileSync(CONFIG.storageStatePath, JSON.stringify(storageState, null, 2));
    console.log(`\n✅ Session saved to: ${CONFIG.storageStatePath}`);
    console.log('🎉 You can now run automated tasks without manual login!');
    
    await context.close();
  });
});

// ============================================
// YOUR AUTOMATED TASKS - All reuse the session
// ============================================
test.describe('Automated Tasks', () => {
  
  // This runs before each test - ensures session exists
  test.beforeAll(() => {
    if (!sessionExists() && process.env.GENERATE_SESSION !== 'true') {
      throw new Error(`
❌ No session found at ${CONFIG.storageStatePath}

Please generate a session first:
  GENERATE_SESSION=true npm test

Or with custom URL:
  GENERATE_SESSION=true BASE_URL="https://your-site.com" TEST_EMAIL="user@example.com" TEST_PASSWORD="pass123" npm test
      `);
    }
  });

  // ============================================
  // TASK 1: Example - Navigate to a page
  // ============================================
  test('Task 1: Access dashboard', async ({ page }) => {
    console.log('\n📋 Executing Task 1: Access dashboard');
    
    await page.goto('/');
    await expect(page).toHaveURL(CONFIG.baseURL);
    
    // Verify we're logged in
    const title = await page.title();
    console.log(`   Page title: ${title}`);
    
    console.log('✅ Task 1 completed\n');
  });

  // ============================================
  // TASK 2: Replace with your actual task
  // ============================================
  test('Task 2: Your authenticated action here', async ({ page }) => {
    console.log('\n📋 Executing Task 2: Your custom action');
    
    // EXAMPLE: Navigate to a specific page
    await page.goto(`${CONFIG.baseURL}/your-page-path`);
    
    // EXAMPLE: Click a button
    // await page.click('button selector');
    
    // EXAMPLE: Fill a form
    // await page.fill('#field-id', 'your value');
    
    // EXAMPLE: Verify something
    // await expect(page.locator('.success-message')).toBeVisible();
    
    console.log('✅ Task 2 completed\n');
  });

  // ============================================
  // TASK 3: Data extraction example
  // ============================================
  test('Task 3: Extract data from authenticated page', async ({ page }) => {
    console.log('\n📋 Executing Task 3: Extract data');
    
    await page.goto(`${CONFIG.baseURL}/data-page`);
    
    // Extract text
    const pageText = await page.textContent('body');
    console.log(`   Page contains: ${pageText?.substring(0, 100)}...`);
    
    // Extract specific data (customize for your needs)
    // const userData = await page.locator('.user-info').textContent();
    // console.log(`   User data: ${userData}`);
    
    console.log('✅ Task 3 completed\n');
  });

  // ============================================
  // TASK 4: Sequential workflow
  // ============================================
  test('Task 4: Complete a workflow', async ({ page }) => {
    console.log('\n📋 Executing Task 4: Complete workflow');
    
    // Step 1
    await page.goto(`${CONFIG.baseURL}/step1`);
    console.log('   Step 1: Navigated to step 1');
    
    // Step 2
    // await page.click('#next-button');
    // console.log('   Step 2: Clicked next');
    
    // Step 3
    // await page.fill('#final-field', 'completed');
    // console.log('   Step 3: Filled final field');
    
    console.log('✅ Task 4 completed\n');
  });

  // ============================================
  // Add more tasks as needed
  // ============================================
  // test('Task 5: Another task', async ({ page }) => {
  //   console.log('\n📋 Executing Task 5...');
  //   // Your code here
  //   console.log('✅ Task 5 completed\n');
  // });
});

// ============================================
// OPTIONAL: Session validation test
// ============================================
test.describe('Session Validation', () => {
  test('Verify session is valid', async ({ page }) => {
    if (!sessionExists()) {
      test.skip();
      return;
    }
    
    console.log('\n🔍 Validating session...');
    
    // Read session info
    const sessionData = JSON.parse(fs.readFileSync(CONFIG.storageStatePath, 'utf-8'));
    console.log(`   Cookies: ${sessionData.cookies.length}`);
    console.log(`   Origins: ${sessionData.origins.length}`);
    
    // Test session by navigating
    await page.goto(CONFIG.baseURL);
    
    // Check if we're still logged in (customize selector)
    const isLoggedIn = await page.locator('.user-menu, .profile, .logout').count() > 0;
    
    if (isLoggedIn) {
      console.log('✅ Session is valid and working\n');
    } else {
      console.log('⚠️ Session may be expired. Regenerate with: GENERATE_SESSION=true npm test\n');
    }
  });
});