import { FullConfig } from '@playwright/test';
import fs from 'fs';

const SESSION_PATH = './auth-session.json';
const isGeneratingSession = process.env.GENERATE_SESSION === 'true';

async function globalSetup(config: FullConfig) {
  console.log('\n🚀 Running global setup...');
  
  // If we're generating a session, ensure we start fresh
  if (isGeneratingSession) {
    if (fs.existsSync(SESSION_PATH)) {
      console.log('🗑️  Removing old session file for fresh generation...');
      fs.unlinkSync(SESSION_PATH);
    }
    console.log('🔐 Session generation mode - will save session after manual 2FA\n');
  } else {
    // Check if session exists for normal test runs
    if (!fs.existsSync(SESSION_PATH)) {
      console.log('⚠️  Warning: No session file found at', SESSION_PATH);
      console.log('💡 To generate a session, run: GENERATE_SESSION=true npm test\n');
    } else {
      console.log('✅ Session file found, will use existing authentication\n');
    }
  }
  
  console.log('✅ Global setup completed\n');
}

export default globalSetup;