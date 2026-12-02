import { getSupabaseClient } from '../../lib/supabase';
import { DbAuditLog } from '../../types/database';
import { AuditLogEntry } from '../../types';

export async function fetchAuditLogs(collegeId?: string | null): Promise<AuditLogEntry[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    // Non-admins are blocked by RLS on audit_logs; return empty only on permission error or surface otherwise
    if (error.code === '42501') {
      return [];
    }
    throw new Error(`Failed to load audit logs: ${error.message}`);
  }

  return ((data || []) as DbAuditLog[]).map((row) => {
    const details = row.details || {};
    const ticketId =
      typeof details.ticket_id === 'string'
        ? details.ticket_id
        : row.resource_id || undefined;
    const prevVal =
      typeof details.previous_status === 'string'
        ? details.previous_status
        : typeof details.previous_role === 'string'
        ? details.previous_role
        : undefined;
    const newVal =
      typeof details.new_status === 'string'
        ? details.new_status
        : typeof details.new_role === 'string'
        ? details.new_role
        : undefined;
    const reason =
      typeof details.note === 'string'
        ? details.note
        : typeof details.feedback === 'string'
        ? details.feedback
        : undefined;

    return {
      id: row.id,
      tenantId: collegeId || undefined,
      ticketId,
      timestamp: row.created_at || new Date().toISOString(),
      actorId: row.user_id || 'system',
      actorName: row.user_email,
      actorRole: 'admin',
      action: row.action,
      previousValue: prevVal,
      newValue: newVal,
      reason,
    };
  });
}
