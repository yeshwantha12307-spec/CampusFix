import { Complaint, Priority } from '../../types';

export interface TicketMetrics {
  routingTimeMinutes: number; // routedAt - createdAt
  responseTimeMinutes: number; // acceptedAt - routedAt
  resolutionTimeHours: number; // completedAt - startedAt or completedAt - routedAt
  verificationTimeHours: number; // verifiedAt - completedAt
  isSlaBreached: boolean;
  slaRemainingMinutes: number;
  slaRemainingText: string;
  escalationLevel: 'None' | 'Staff' | 'Responsible Department Admin' | 'College Admin';
}

export const SLA_HOURS_BY_PRIORITY: Record<Priority, number> = {
  Critical: 2,
  High: 8,
  Medium: 24,
  Low: 72,
};

/**
 * Calculates operational turnaround times and SLA compliance for a ticket.
 * SLA begins when the responsible team receives the ticket (routedAt).
 */
export function calculateTicketMetrics(complaint: Complaint): TicketMetrics {
  const now = Date.now();
  const createdTime = new Date(complaint.createdAt || complaint.created_at || now).getTime();
  const routedTime = complaint.routedAt || complaint.routed_at
    ? new Date(complaint.routedAt || complaint.routed_at!).getTime()
    : createdTime;

  // Routing time
  const routingTimeMinutes = Math.max(0, Math.round((routedTime - createdTime) / (1000 * 60)));

  // Response time (time until accepted or started)
  let responseTimeMinutes = 0;
  if (complaint.acceptedAt || complaint.accepted_at) {
    const acceptedTime = new Date(complaint.acceptedAt || complaint.accepted_at!).getTime();
    responseTimeMinutes = Math.max(0, Math.round((acceptedTime - routedTime) / (1000 * 60)));
  } else if (complaint.status !== 'Submitted' && complaint.status !== 'AI Analyzed') {
    responseTimeMinutes = Math.max(0, Math.round((now - routedTime) / (1000 * 60)));
  }

  // Resolution time
  let resolutionTimeHours = 0;
  if (complaint.completedAt || complaint.completed_at || complaint.resolvedAt || complaint.resolved_at) {
    const completedTime = new Date(
      complaint.completedAt || complaint.completed_at || complaint.resolvedAt || complaint.resolved_at!
    ).getTime();
    resolutionTimeHours = Number(((completedTime - routedTime) / (1000 * 60 * 60)).toFixed(1));
  } else {
    resolutionTimeHours = Number(((now - routedTime) / (1000 * 60 * 60)).toFixed(1));
  }

  // Verification time
  let verificationTimeHours = 0;
  if (complaint.verifiedAt || complaint.verified_at) {
    const verifiedTime = new Date(complaint.verifiedAt || complaint.verified_at!).getTime();
    const completedTime = complaint.completedAt || complaint.completed_at
      ? new Date(complaint.completedAt || complaint.completed_at!).getTime()
      : routedTime;
    verificationTimeHours = Number(((verifiedTime - completedTime) / (1000 * 60 * 60)).toFixed(1));
  }

  // Target SLA window
  const targetSlaHours = complaint.sla?.totalHours || SLA_HOURS_BY_PRIORITY[complaint.priority] || 24;
  const deadlineMs = routedTime + targetSlaHours * 60 * 60 * 1000;
  const remainingMs = deadlineMs - now;
  const isResolved = complaint.status === 'Resolved' || complaint.status === 'Work Completed';

  const isSlaBreached = !isResolved && remainingMs <= 0;
  const slaRemainingMinutes = Math.round(remainingMs / (1000 * 60));

  let slaRemainingText = '';
  if (isResolved) {
    slaRemainingText = 'Resolved within SLA';
  } else if (isSlaBreached) {
    const overdueHours = Math.abs(Math.floor(slaRemainingMinutes / 60));
    const overdueMins = Math.abs(slaRemainingMinutes % 60);
    slaRemainingText = `SLA BREACHED (${overdueHours}h ${overdueMins}m overdue)`;
  } else {
    const hours = Math.floor(slaRemainingMinutes / 60);
    const mins = Math.abs(slaRemainingMinutes % 60);
    slaRemainingText = `${hours}h ${mins}m remaining`;
  }

  // Determine Escalation Level (Section 23: Staff -> Responsible Dept Admin -> College Admin)
  let escalationLevel: TicketMetrics['escalationLevel'] = 'None';
  if (!isResolved) {
    if (isSlaBreached) {
      escalationLevel = 'College Admin'; // Breached -> escalated to top College Admin
    } else if (slaRemainingMinutes <= targetSlaHours * 0.25 * 60) {
      escalationLevel = 'Responsible Department Admin'; // <25% SLA remaining
    } else if (complaint.status === 'Assigned') {
      escalationLevel = 'Staff';
    }
  }

  return {
    routingTimeMinutes,
    responseTimeMinutes,
    resolutionTimeHours,
    verificationTimeHours,
    isSlaBreached,
    slaRemainingMinutes,
    slaRemainingText,
    escalationLevel,
  };
}
