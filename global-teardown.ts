// global-teardown.ts
import { FullConfig } from '@playwright/test';
import fs from 'fs';

const SESSION_PATH = './auth-session.json';

async function globalTeardown(config: FullConfig) {
  console.log('\n🧹 Running global teardown...');
  
  // Clean up session if requested
  if (process.env.CLEANUP_SESSION === 'true') {
    if (fs.existsSync(SESSION_PATH)) {
      fs.unlinkSync(SESSION_PATH);
      console.log('🗑️  Session file cleaned up');
    }
  }
  
  // Optional: Archive session for debugging
  if (process.env.ARCHIVE_SESSION === 'true' && fs.existsSync(SESSION_PATH)) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const archivePath = `./auth-session-${timestamp}.json`;
    fs.copyFileSync(SESSION_PATH, archivePath);
    console.log(`📦 Session archived to: ${archivePath}`);
  }
  
  console.log('✅ Global teardown complete\n');
}

export default globalTeardown;