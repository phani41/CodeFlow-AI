import './config/env.js';
import { createApp } from './app.js';
import { env, validateStartupConfig } from './config/env.js';

const app = createApp();

if (env.NODE_ENV !== 'test') {
  const startup = validateStartupConfig();
  for (const warning of startup.warnings) {
    console.warn(`[CodeFlow API config] ${warning}`);
  }
  app.listen(env.PORT, () => {
    console.info(`CodeFlow API listening on ${env.PORT} (Supabase: ${startup.supabaseReady}, Clerk: ${startup.clerkReady})`);
  });
}

export { app };
