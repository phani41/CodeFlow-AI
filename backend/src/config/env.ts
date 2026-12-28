import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: new URL('../../../.env', import.meta.url) });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173'),
  AI_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000'),
  AI_SERVICE_SECRET: z.string().default(''),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300_000).default(150_000),
  EXECUTION_PROVIDER: z.enum(['auto', 'none', 'judge0', 'external-http']).default('auto'),
  JUDGE0_API_URL: z.string().url().optional().or(z.literal('')).default(''),
  JUDGE0_API_KEY: z.string().optional().default(''),
  JUDGE0_API_HOST: z.string().optional().default(''),
  JUDGE0_AUTH_HEADER: z.string().optional().default('X-Auth-Token'),
  EXECUTION_PROVIDER_URL: z.string().url().optional().or(z.literal('')).default(''),
  EXECUTION_PROVIDER_API_KEY: z.string().optional().default(''),
  EXECUTION_TIMEOUT_MS: z.coerce.number().int().min(500).max(20_000).default(5000),
  EXECUTION_MEMORY_LIMIT_KB: z.coerce.number().int().min(16_384).max(512_000).default(131_072),
  EXECUTION_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(30),
  WORKSPACE_SECRET_KEY: z.string().optional().default(''),
  SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  DATABASE_URL: z.string().optional().default(''),
  CLERK_SECRET_KEY: z.string().optional().default(''),
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().optional().default(''),
  VITE_CLERK_PUBLISHABLE_KEY: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
  throw new Error(`Invalid backend environment configuration for fields: ${fields}`);
}

export const env = parsed.data;

export function supabaseConfigured(): boolean {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
}

export function clerkServerConfigured(): boolean {
  return Boolean(env.CLERK_SECRET_KEY);
}

export function validateStartupConfig(): {
  supabaseReady: boolean;
  clerkReady: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (!supabaseConfigured()) {
    warnings.push('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for database operations.');
  }
  if (!clerkServerConfigured()) {
    warnings.push('CLERK_SECRET_KEY is required to verify Clerk session JWTs on protected API routes.');
  }
  if (env.EXECUTION_PROVIDER === 'judge0' && !env.JUDGE0_API_URL && !env.EXECUTION_PROVIDER_URL) {
    warnings.push('EXECUTION_PROVIDER=judge0 requires JUDGE0_API_URL (e.g. https://judge0-ce.p.rapidapi.com or https://ce.judge0.com).');
  }
  if (env.EXECUTION_PROVIDER === 'external-http' && !env.EXECUTION_PROVIDER_URL) {
    warnings.push('EXECUTION_PROVIDER=external-http requires EXECUTION_PROVIDER_URL.');
  }
  if (env.NODE_ENV === 'production') {
    if (/localhost|127\.0\.0\.1/.test(env.FRONTEND_ORIGIN)) {
      warnings.push('FRONTEND_ORIGIN still points to localhost in production.');
    }
    if (/localhost|127\.0\.0\.1/.test(env.AI_SERVICE_URL)) {
      warnings.push('AI_SERVICE_URL still points to localhost in production.');
    }
    if (!env.AI_SERVICE_SECRET) {
      warnings.push('AI_SERVICE_SECRET should be configured when forwarding AI requests in production.');
    }
    if (!env.WORKSPACE_SECRET_KEY) {
      warnings.push('WORKSPACE_SECRET_KEY should be configured in production for stable secret env encryption.');
    }
  }
  return {
    supabaseReady: supabaseConfigured(),
    clerkReady: clerkServerConfigured(),
    warnings,
  };
}
