import { createClerkClient, type ClerkClient } from '@clerk/express';
import { clerkServerConfigured, env } from './env.js';

let cachedClerk: ClerkClient | null = null;

export function getClerkClient(): ClerkClient {
  if (!clerkServerConfigured()) {
    throw Object.assign(
      new Error('Clerk backend credentials (CLERK_SECRET_KEY) are not configured.'),
      { status: 503, code: 'clerk_unconfigured' }
    );
  }

  if (!cachedClerk) {
    cachedClerk = createClerkClient({
      secretKey: env.CLERK_SECRET_KEY,
      publishableKey: env.VITE_CLERK_PUBLISHABLE_KEY || undefined,
    });
  }

  return cachedClerk;
}

export interface ClerkUserSummary {
  clerkUserId: string;
  email: string;
  name: string;
  avatarInitials: string;
  avatarUrl: string | null;
}

export function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CF';
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'CF';
}

export async function fetchClerkUserSummary(clerkUserId: string): Promise<ClerkUserSummary> {
  const client = getClerkClient();
  const user = await client.users.getUser(clerkUserId);
  const primaryEmail =
    user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress ||
    user.emailAddresses[0]?.emailAddress ||
    `${clerkUserId}@clerk.local`;
  const fullName =
    [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
    user.username ||
    primaryEmail.split('@')[0] ||
    'Student';

  return {
    clerkUserId,
    email: primaryEmail,
    name: fullName,
    avatarInitials: buildInitials(fullName),
    avatarUrl: user.imageUrl || null,
  };
}

export function resetClerkClientForTests(): void {
  cachedClerk = null;
}
