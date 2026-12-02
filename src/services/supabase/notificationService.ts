import { getSupabaseClient } from '../../lib/supabase';
import { DbNotification } from '../../types/database';
import { NotificationItem } from '../../types';

function mapNotificationType(raw: string): NotificationItem['type'] {
  const valid: NotificationItem['type'][] = [
    'assignment',
    'status_change',
    'urgent_alert',
    'resolution',
    'verification_request',
    'reopened',
    'duplicate_merged',
    'incident_alert',
  ];
  return valid.includes(raw as NotificationItem['type'])
    ? (raw as NotificationItem['type'])
    : 'status_change';
}

export async function fetchUserNotifications(userId: string): Promise<NotificationItem[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(`Failed to load notifications: ${error.message}`);
  }

  return ((data || []) as DbNotification[]).map((n) => ({
    id: n.id,
    userId: n.user_id,
    complaintId: n.problem_id || undefined,
    ticketId: n.ticket_id || undefined,
    title: n.title,
    message: n.message,
    type: mapNotificationType(n.notification_type),
    read: Boolean(n.is_read),
    createdAt: n.created_at || new Date().toISOString(),
  }));
}

export async function markSupabaseNotificationRead(notificationId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId);

  if (error) {
    throw new Error(`Failed to mark notification read: ${error.message}`);
  }
}

export async function markAllSupabaseNotificationsRead(userId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw new Error(`Failed to mark all notifications read: ${error.message}`);
  }
}
