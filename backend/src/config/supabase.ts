import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.types.js';
import { env, supabaseConfigured } from './env.js';

let cachedClient: SupabaseClient<Database> | null = null;

/**
 * Single server-side Supabase PostgreSQL client configured with the service-role key.
 * Must only be invoked on the Express backend after Clerk JWT verification has confirmed caller identity.
 */
export function getSupabaseClient(): SupabaseClient<Database> {
  if (!supabaseConfigured()) {
    throw Object.assign(
      new Error('Supabase credentials (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) are not configured.'),
      { status: 503, code: 'supabase_unconfigured' }
    );
  }

  if (!cachedClient) {
    cachedClient = createClient<Database>(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  }

  return cachedClient;
}

export async function verifySupabaseConnection(): Promise<{ ok: boolean; error?: string }> {
  if (!supabaseConfigured()) {
    return { ok: false, error: 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.' };
  }
  try {
    const client = getSupabaseClient();
    const { error } = await client.from('learning_topics').select('id').limit(1);
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unknown connection error' };
  }
}

export function resetSupabaseClientForTests(): void {
  cachedClient = null;
}
