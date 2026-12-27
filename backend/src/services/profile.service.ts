import { buildInitials, fetchClerkUserSummary } from '../config/clerk.js';
import { clerkServerConfigured } from '../config/env.js';
import { getSupabaseClient } from '../config/supabase.js';
import { AppError, mapDatabaseError } from '../middleware/errorHandler.js';
import type { Database } from '../types/database.types.js';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type SettingsRow = Database['public']['Tables']['user_settings']['Row'];

export interface ProfileDto {
  id: string;
  clerkUserId: string;
  name: string;
  email: string;
  avatarInitials: string;
  avatarUrl: string | null;
  bio: string;
  experience: 'Beginner' | 'Intermediate' | 'Advanced';
  preferredLanguage: 'JavaScript' | 'Python' | 'TypeScript';
  learningGoals: string[];
  topicsOfInterest: string[];
  onboardingComplete: boolean;
  joinedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SettingsDto {
  uiTheme: 'light' | 'dark';
  editorTheme: 'dark' | 'midnight' | 'light';
  editorFontSize: number;
  defaultReplaySpeed: number;
  showInlineHints: boolean;
  notifications: {
    streakReminders: boolean;
    weeklyDigest: boolean;
    misconceptionAlerts: boolean;
    newExercises: boolean;
  };
  updatedAt: string;
}

export function mapProfileRow(row: ProfileRow): ProfileDto {
  return {
    id: row.id,
    clerkUserId: row.clerk_user_id,
    name: row.name,
    email: row.email,
    avatarInitials: row.avatar_initials,
    avatarUrl: row.avatar_url,
    bio: row.bio,
    experience: row.experience as ProfileDto['experience'],
    preferredLanguage: row.preferred_language as ProfileDto['preferredLanguage'],
    learningGoals: row.learning_goals,
    topicsOfInterest: row.topics_of_interest,
    onboardingComplete: row.onboarding_complete,
    joinedAt: row.joined_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapSettingsRow(row: SettingsRow): SettingsDto {
  return {
    uiTheme: row.ui_theme as SettingsDto['uiTheme'],
    editorTheme: row.editor_theme as SettingsDto['editorTheme'],
    editorFontSize: row.editor_font_size,
    defaultReplaySpeed: row.default_replay_speed,
    showInlineHints: row.show_inline_hints,
    notifications: {
      streakReminders: row.notify_streak_reminders,
      weeklyDigest: row.notify_weekly_digest,
      misconceptionAlerts: row.notify_misconception_alerts,
      newExercises: row.notify_new_exercises,
    },
    updatedAt: row.updated_at,
  };
}

function normalizeLanguage(value?: string): 'JavaScript' | 'Python' | 'TypeScript' | undefined {
  if (!value) return undefined;
  const lower = value.toLowerCase();
  if (lower === 'python') return 'Python';
  if (lower === 'typescript') return 'TypeScript';
  return 'JavaScript';
}

export async function resolveOrSyncProfile(clerkUserId: string): Promise<ProfileDto> {
  const supabase = getSupabaseClient();
  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('*')
    .eq('clerk_user_id', clerkUserId)
    .maybeSingle();

  if (fetchError) {
    throw mapDatabaseError(fetchError, 'Failed to resolve student profile.');
  }

  if (existing) {
    if (existing.deleted_at) {
      throw new AppError(403, 'account_deleted', 'This account has been deactivated or deleted.');
    }
    return mapProfileRow(existing);
  }

  let email = `${clerkUserId}@clerk.local`;
  let name = 'Student';
  let avatarInitials = 'CF';
  let avatarUrl: string | null = null;

  if (clerkServerConfigured()) {
    try {
      const summary = await fetchClerkUserSummary(clerkUserId);
      email = summary.email;
      name = summary.name;
      avatarInitials = summary.avatarInitials;
      avatarUrl = summary.avatarUrl;
    } catch {
      // Fall back cleanly if Clerk API call is unavailable during offline verification
    }
  }

  const { data: rpcResult, error: rpcError } = await supabase.rpc('rpc_sync_clerk_user', {
    p_clerk_user_id: clerkUserId,
    p_email: email,
    p_name: name,
    p_avatar_initials: avatarInitials,
    p_avatar_url: avatarUrl ?? undefined,
  });

  if (rpcError) {
    throw mapDatabaseError(rpcError, 'Failed to initialize student profile.');
  }

  const payload = rpcResult as { profile?: ProfileRow } | null;
  if (!payload?.profile) {
    throw new AppError(500, 'database_error', 'Profile synchronization returned an empty response.');
  }

  return mapProfileRow(payload.profile);
}

export async function getProfileById(profileId: string): Promise<ProfileDto> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', profileId)
    .is('deleted_at', null)
    .single();

  if (error) {
    throw mapDatabaseError(error, 'Failed to load profile.');
  }

  return mapProfileRow(data);
}

export async function updateProfileById(
  profileId: string,
  input: {
    name?: string;
    displayName?: string;
    bio?: string;
    avatarInitials?: string;
    experience?: 'Beginner' | 'Intermediate' | 'Advanced';
    preferredLanguage?: 'JavaScript' | 'Python' | 'TypeScript';
    language?: string;
    learningGoals?: string[];
    goals?: string[];
    topicsOfInterest?: string[];
    onboardingComplete?: boolean;
  }
): Promise<ProfileDto> {
  const supabase = getSupabaseClient();
  const nextName = input.name ?? input.displayName;
  const nextLanguage = input.preferredLanguage ?? normalizeLanguage(input.language);
  const nextGoals = input.learningGoals ?? input.goals;

  const updatePayload: Database['public']['Tables']['profiles']['Update'] = {};
  if (nextName !== undefined) {
    updatePayload.name = nextName;
    if (input.avatarInitials === undefined) {
      updatePayload.avatar_initials = buildInitials(nextName);
    }
  }
  if (input.avatarInitials !== undefined) updatePayload.avatar_initials = input.avatarInitials;
  if (input.bio !== undefined) updatePayload.bio = input.bio;
  if (input.experience !== undefined) updatePayload.experience = input.experience;
  if (nextLanguage !== undefined) updatePayload.preferred_language = nextLanguage;
  if (nextGoals !== undefined) updatePayload.learning_goals = nextGoals;
  if (input.topicsOfInterest !== undefined) updatePayload.topics_of_interest = input.topicsOfInterest;
  if (input.onboardingComplete !== undefined) updatePayload.onboarding_complete = input.onboardingComplete;

  if (Object.keys(updatePayload).length === 0) {
    return getProfileById(profileId);
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(updatePayload)
    .eq('id', profileId)
    .is('deleted_at', null)
    .select('*')
    .single();

  if (error) {
    throw mapDatabaseError(error, 'Failed to update profile.');
  }

  return mapProfileRow(data);
}

export async function getUserSettings(profileId: string, clerkUserId: string): Promise<SettingsDto> {
  const supabase = getSupabaseClient();
  const { data: existing, error: selectErr } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', profileId)
    .maybeSingle();

  if (selectErr) {
    throw mapDatabaseError(selectErr, 'Failed to load user settings.');
  }

  if (existing) {
    return mapSettingsRow(existing);
  }

  const { data: inserted, error: insertErr } = await supabase
    .from('user_settings')
    .upsert(
      { user_id: profileId, clerk_user_id: clerkUserId },
      { onConflict: 'user_id' }
    )
    .select('*')
    .single();

  if (insertErr) {
    throw mapDatabaseError(insertErr, 'Failed to initialize user settings.');
  }

  return mapSettingsRow(inserted);
}

export async function updateUserSettings(
  profileId: string,
  clerkUserId: string,
  input: {
    uiTheme?: 'light' | 'dark';
    editorTheme?: 'dark' | 'midnight' | 'light';
    editorFontSize?: number;
    defaultReplaySpeed?: number;
    showInlineHints?: boolean;
    notifications?: {
      streakReminders?: boolean;
      weeklyDigest?: boolean;
      misconceptionAlerts?: boolean;
      newExercises?: boolean;
    };
  }
): Promise<SettingsDto> {
  await getUserSettings(profileId, clerkUserId);
  const supabase = getSupabaseClient();

  const updatePayload: Database['public']['Tables']['user_settings']['Update'] = {};
  if (input.uiTheme !== undefined) updatePayload.ui_theme = input.uiTheme;
  if (input.editorTheme !== undefined) updatePayload.editor_theme = input.editorTheme;
  if (input.editorFontSize !== undefined) updatePayload.editor_font_size = input.editorFontSize;
  if (input.defaultReplaySpeed !== undefined) updatePayload.default_replay_speed = input.defaultReplaySpeed;
  if (input.showInlineHints !== undefined) updatePayload.show_inline_hints = input.showInlineHints;
  if (input.notifications?.streakReminders !== undefined) {
    updatePayload.notify_streak_reminders = input.notifications.streakReminders;
  }
  if (input.notifications?.weeklyDigest !== undefined) {
    updatePayload.notify_weekly_digest = input.notifications.weeklyDigest;
  }
  if (input.notifications?.misconceptionAlerts !== undefined) {
    updatePayload.notify_misconception_alerts = input.notifications.misconceptionAlerts;
  }
  if (input.notifications?.newExercises !== undefined) {
    updatePayload.notify_new_exercises = input.notifications.newExercises;
  }

  const { data, error } = await supabase
    .from('user_settings')
    .update(updatePayload)
    .eq('user_id', profileId)
    .select('*')
    .single();

  if (error) {
    throw mapDatabaseError(error, 'Failed to update user settings.');
  }

  return mapSettingsRow(data);
}

export interface ClerkWebhookUserPayload {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
  image_url?: string | null;
  primary_email_address_id?: string | null;
  email_addresses?: Array<{ id: string; email_address: string }>;
}

export async function syncUserFromClerkWebhook(
  eventId: string,
  eventType: string,
  user: ClerkWebhookUserPayload
): Promise<{ duplicate: boolean; clerkUserId: string }> {
  const supabase = getSupabaseClient();
  const primaryEmail =
    user.email_addresses?.find((e) => e.id === user.primary_email_address_id)?.email_address ||
    user.email_addresses?.[0]?.email_address ||
    `${user.id}@clerk.local`;
  const fullName =
    [user.first_name, user.last_name].filter(Boolean).join(' ').trim() ||
    user.username ||
    primaryEmail.split('@')[0] ||
    'Student';

  const { data, error } = await supabase.rpc('rpc_sync_clerk_user', {
    p_clerk_user_id: user.id,
    p_email: primaryEmail,
    p_name: fullName,
    p_avatar_initials: buildInitials(fullName),
    p_avatar_url: user.image_url ?? undefined,
    p_event_id: eventId,
    p_event_type: eventType,
  });

  if (error) {
    throw mapDatabaseError(error, 'Failed to process Clerk user webhook sync.');
  }

  const result = data as { duplicate?: boolean } | null;
  const duplicate = Boolean(result?.duplicate);

  if (!duplicate && eventType === 'user.updated') {
    await supabase
      .from('profiles')
      .update({
        email: primaryEmail,
        name: fullName,
        avatar_initials: buildInitials(fullName),
        avatar_url: user.image_url ?? null,
      })
      .eq('clerk_user_id', user.id);
  }

  return { duplicate, clerkUserId: user.id };
}

export async function handleClerkUserDeletedWebhook(
  eventId: string,
  clerkUserId: string
): Promise<{ duplicate: boolean; deleted: boolean }> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('rpc_handle_clerk_user_deleted', {
    p_clerk_user_id: clerkUserId,
    p_event_id: eventId,
  });

  if (error) {
    throw mapDatabaseError(error, 'Failed to handle Clerk user deletion webhook.');
  }

  const result = data as { duplicate?: boolean; deleted?: boolean } | null;
  return { duplicate: Boolean(result?.duplicate), deleted: Boolean(result?.deleted) };
}
