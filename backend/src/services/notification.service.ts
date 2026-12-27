import { getSupabaseClient } from '../config/supabase.js';
import { AppError, mapDatabaseError } from '../middleware/errorHandler.js';
import type { CursorPage } from '../types.js';
import type { Database } from '../types/database.types.js';
import { buildCursorFilter, decodeCursor, finalizeCursorPage } from '../utils/pagination.js';

type NotificationRow = Database['public']['Tables']['notifications']['Row'];

export interface NotificationDto {
  id: string;
  title: string;
  description: string;
  kind: 'insight' | 'achievement' | 'reminder';
  link: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

function mapNotificationRow(row: NotificationRow): NotificationDto {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    kind: row.kind as NotificationDto['kind'],
    link: row.link,
    read: row.read,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listNotifications(
  profileId: string,
  params: {
    limit: number;
    cursor?: string;
    sortOrder?: 'asc' | 'desc';
    read?: boolean;
    kind?: string;
  }
): Promise<CursorPage<NotificationDto>> {
  const supabase = getSupabaseClient();
  const sortOrder = params.sortOrder ?? 'desc';
  const ascending = sortOrder === 'asc';
  const decoded = decodeCursor(params.cursor);
  if (params.cursor && !decoded) {
    throw new AppError(400, 'validation', 'Invalid pagination cursor.');
  }

  let query = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', profileId)
    .order('created_at', { ascending })
    .order('id', { ascending })
    .limit(params.limit + 1);

  if (params.read !== undefined) query = query.eq('read', params.read);
  if (params.kind) query = query.eq('kind', params.kind);
  if (decoded) {
    query = query.or(buildCursorFilter(decoded, 'created_at', sortOrder));
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to load notifications.');

  return finalizeCursorPage(data ?? [], params.limit, 'created_at', 'id', mapNotificationRow);
}

export async function createNotification(
  profileId: string,
  clerkUserId: string,
  input: {
    title: string;
    description: string;
    kind: 'insight' | 'achievement' | 'reminder';
    link: string;
  }
): Promise<NotificationDto> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .insert({
      user_id: profileId,
      clerk_user_id: clerkUserId,
      title: input.title,
      description: input.description,
      kind: input.kind,
      link: input.link,
      read: false,
    })
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to create notification.');
  return mapNotificationRow(data);
}

export async function markNotificationRead(
  profileId: string,
  notificationId: string,
  read: boolean
): Promise<NotificationDto> {
  const supabase = getSupabaseClient();
  const { data: existing, error: selErr } = await supabase
    .from('notifications')
    .select('id, user_id')
    .eq('id', notificationId)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to find notification.');
  if (!existing) throw new AppError(404, 'not_found', 'Notification not found.');
  if (existing.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to update this notification.');
  }

  const { data, error } = await supabase
    .from('notifications')
    .update({ read })
    .eq('id', notificationId)
    .eq('user_id', profileId)
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to update notification.');
  return mapNotificationRow(data);
}

export async function markAllNotificationsRead(profileId: string): Promise<{ updatedCount: number }> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', profileId)
    .eq('read', false)
    .select('id');

  if (error) throw mapDatabaseError(error, 'Failed to mark notifications read.');
  return { updatedCount: (data ?? []).length };
}

export async function deleteNotification(profileId: string, notificationId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { data: existing, error: selErr } = await supabase
    .from('notifications')
    .select('id, user_id')
    .eq('id', notificationId)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to find notification.');
  if (!existing) throw new AppError(404, 'not_found', 'Notification not found.');
  if (existing.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to delete this notification.');
  }

  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', notificationId)
    .eq('user_id', profileId);

  if (error) throw mapDatabaseError(error, 'Failed to delete notification.');
}
