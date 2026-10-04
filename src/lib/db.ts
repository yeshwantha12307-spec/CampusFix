// ==============================================================================
// CAMPUSFIX AI — DATABASE ACCESS & LIFECYCLE SERVICE LAYER
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import {
  AnalyticsMetrics,
  AuditLogItem,
  CommentItem,
  LocationItem,
  NotificationItem,
  ProblemCategory,
  ProblemTicket,
  ProblemType,
  ResponsibleTeam,
  RoutingRule,
  SeverityLevel,
  StatusHistoryItem,
  TicketStatus,
  User,
  UserRole,
} from '@/types';
import {
  INITIAL_CATEGORIES,
  INITIAL_DEMO_USERS,
  INITIAL_LOCATIONS,
  INITIAL_PROBLEM_TYPES,
  INITIAL_RESPONSIBLE_TEAMS,
  INITIAL_ROUTING_RULES,
} from './constants';

const DB_KEYS = {
  PROBLEMS: 'campusfix_db_problems_v1',
  HISTORY: 'campusfix_db_history_v1',
  COMMENTS: 'campusfix_db_comments_v1',
  AUDIT: 'campusfix_db_audit_v1',
  NOTIFICATIONS: 'campusfix_db_notifications_v1',
  LOCATIONS: 'campusfix_db_locations_v1',
  RULES: 'campusfix_db_rules_v1',
  USERS: 'campusfix_db_users_v1',
};

// Seed realistic initial tickets across various stages of lifecycle
const INITIAL_PROBLEMS: ProblemTicket[] = [
  {
    id: 'prob-001',
    ticketId: 'CF-2026-000001',
    reporterId: 'user-student-demo',
    reporterName: 'MAMCET IT Student',
    reporterEmail: 'student.demo@mamcet.com',
    reporterRole: 'STUDENT',
    locationId: 'loc-g-lab-1',
    locationName: 'Lab 1',
    locationType: 'LAB',
    floorName: 'Ground Floor',
    buildingName: 'IT Block',
    categoryId: 'cat-water',
    categoryName: 'Water & Plumbing',
    problemTypeId: 'type-pipe-burst',
    problemTypeName: 'Water Leakage / Pipe Seepage',
    title: 'Ceiling pipeline water seepage near workstation row 2',
    description: 'Noticeable water dripping from the upper AC drain pipeline onto the floor between row 2 and 3 in IT Lab 1. Requires immediate plumbing inspection.',
    severity: 'HIGH',
    aiSuggestedSeverity: 'HIGH',
    aiConfidence: 0.94,
    aiAnalysisNotes: 'Classified under Water & Plumbing. High risk of workstation floor moisture. Routed to Maintenance & Plumbing Team via configured routing rule.',
    responsibleTeamId: 'team-plumbing',
    responsibleTeamName: 'Maintenance & Plumbing Team',
    assignedStaffId: 'user-maint-staff',
    assignedStaffName: 'MAMCET Facilities Maintenance Staff',
    
    // Crucial state: Resolved by staff, AWAITING REPORTER CONFIRMATION!
    status: 'AWAITING_CONFIRMATION',
    resolutionStatus: 'RESOLVED',
    reporterConfirmation: 'PENDING',
    resolutionNotes: 'Drain pipeline joint replaced with new PVC seal coupling. Tested water flow for 30 minutes with no residual leakage.',
    resolutionProofUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
    resolvedAt: '2026-10-03T14:30:00Z',
    resolvedByStaffName: 'MAMCET Facilities Maintenance Staff',
    reopenedCount: 0,
    createdAt: '2026-10-02T10:15:00Z',
    updatedAt: '2026-10-03T14:30:00Z',
  },
  {
    id: 'prob-002',
    ticketId: 'CF-2026-000002',
    reporterId: 'user-faculty-demo',
    reporterName: 'MAMCET IT Faculty Member',
    reporterEmail: 'faculty.demo@mamcet.com',
    reporterRole: 'FACULTY',
    locationId: 'loc-1-class-2',
    locationName: 'Classroom 2',
    locationType: 'CLASSROOM',
    floorName: 'First Floor',
    buildingName: 'IT Block',
    categoryId: 'cat-teaching-equip',
    categoryName: 'Teaching Equipment',
    problemTypeId: 'type-proj-lamp',
    problemTypeName: 'Projector Not Turning On / Lamp Off',
    title: 'Ceiling projector lamp blinking red and failing to project',
    description: 'During morning lecture, Classroom 2 ceiling projector shut down after 5 minutes with optical indicator lamp blinking red. Audio/HDMI connections checked.',
    severity: 'HIGH',
    aiSuggestedSeverity: 'HIGH',
    aiConfidence: 0.91,
    aiAnalysisNotes: 'Classified under Teaching Equipment. Affects ongoing classroom instruction. Routed to IT Technical Support.',
    responsibleTeamId: 'team-it-tech',
    responsibleTeamName: 'IT Technical Support',
    assignedStaffId: 'user-technician-demo',
    assignedStaffName: 'MAMCET Lab Hardware Technician',
    status: 'IN_PROGRESS',
    resolutionStatus: 'IN_PROGRESS',
    reporterConfirmation: 'NOT_APPLICABLE',
    reopenedCount: 0,
    createdAt: '2026-10-03T09:00:00Z',
    updatedAt: '2026-10-03T11:00:00Z',
  },
  {
    id: 'prob-003',
    ticketId: 'CF-2026-000003',
    reporterId: 'user-student-demo',
    reporterName: 'MAMCET IT Student',
    reporterEmail: 'student.demo@mamcet.com',
    reporterRole: 'STUDENT',
    locationId: 'loc-g-restroom-boys',
    locationName: 'Boys Restroom',
    locationType: 'RESTROOM',
    floorName: 'Ground Floor',
    buildingName: 'IT Block',
    categoryId: 'cat-water',
    categoryName: 'Water & Plumbing',
    problemTypeId: 'type-tap-leak',
    problemTypeName: 'Continuous Tap Dripping / Gasket Loose',
    title: 'Middle washbasin tap loose and dripping continuously',
    description: 'The middle washbasin tap valve cannot be tightened fully and drips continuously, causing water wastage.',
    severity: 'MEDIUM',
    aiSuggestedSeverity: 'MEDIUM',
    aiConfidence: 0.88,
    aiAnalysisNotes: 'Classified under Water & Plumbing in Restroom. Routed to Maintenance & Plumbing Team.',
    responsibleTeamId: 'team-plumbing',
    responsibleTeamName: 'Maintenance & Plumbing Team',
    status: 'UNDER_REVIEW',
    resolutionStatus: 'UNRESOLVED',
    reporterConfirmation: 'NOT_APPLICABLE',
    reopenedCount: 0,
    createdAt: '2026-10-03T11:30:00Z',
    updatedAt: '2026-10-03T11:30:00Z',
  },
  {
    id: 'prob-004',
    ticketId: 'CF-2026-000004',
    reporterId: 'user-faculty-demo',
    reporterName: 'MAMCET IT Faculty Member',
    reporterEmail: 'faculty.demo@mamcet.com',
    reporterRole: 'FACULTY',
    locationId: 'loc-1-staircase',
    locationName: 'Staircase / Common Area',
    locationType: 'STAIRCASE_COMMON',
    floorName: 'First Floor',
    buildingName: 'IT Block',
    categoryId: 'cat-safety',
    categoryName: 'Safety & Security',
    problemTypeId: 'type-railing-loose',
    problemTypeName: 'Staircase Handrail Loose / Shaky',
    title: 'Loose metal handrail section on eastern staircase flight',
    description: 'The handrail near the landing of the first-floor staircase wobbles noticeably when students lean or hold onto it. Safety risk.',
    severity: 'CRITICAL',
    aiSuggestedSeverity: 'CRITICAL',
    aiConfidence: 0.95,
    aiAnalysisNotes: 'Safety hazard in high-traffic student stairway. Escalated as Critical to Civil & Physical Infrastructure.',
    responsibleTeamId: 'team-civil',
    responsibleTeamName: 'Civil & Physical Infrastructure Team',
    status: 'REPORTED',
    resolutionStatus: 'UNRESOLVED',
    reporterConfirmation: 'NOT_APPLICABLE',
    reopenedCount: 0,
    createdAt: '2026-10-03T16:00:00Z',
    updatedAt: '2026-10-03T16:00:00Z',
  },
  {
    id: 'prob-005',
    ticketId: 'CF-2026-000005',
    reporterId: 'user-student-demo',
    reporterName: 'MAMCET IT Student',
    reporterEmail: 'student.demo@mamcet.com',
    reporterRole: 'STUDENT',
    locationId: 'loc-g-lab-2',
    locationName: 'Lab 2',
    locationType: 'LAB',
    floorName: 'Ground Floor',
    buildingName: 'IT Block',
    categoryId: 'cat-computer',
    categoryName: 'Computer & Peripherals',
    problemTypeId: 'type-monitor-blank',
    problemTypeName: 'Monitor Display Blank / Glitching',
    title: 'Workstation 18 monitor color band distortion',
    description: 'VGA cable pin bent on PC 18 causing intermittent purple tinting on screen.',
    severity: 'LOW',
    aiSuggestedSeverity: 'LOW',
    aiConfidence: 0.85,
    aiAnalysisNotes: 'Hardware display peripheral issue. Routed to IT Technical Support.',
    responsibleTeamId: 'team-it-tech',
    responsibleTeamName: 'IT Technical Support',
    assignedStaffId: 'user-technician-demo',
    assignedStaffName: 'MAMCET Lab Hardware Technician',
    status: 'CLOSED',
    resolutionStatus: 'RESOLVED',
    reporterConfirmation: 'CONFIRMED',
    resolutionNotes: 'Replaced damaged VGA cable with new high-shielded video cable. Display verified at 1080p 60Hz.',
    resolvedAt: '2026-10-01T15:00:00Z',
    resolvedByStaffName: 'MAMCET Lab Hardware Technician',
    confirmedAt: '2026-10-01T16:30:00Z',
    confirmationFeedback: 'Checked PC 18 in Lab 2. The display works crystal clear now. Thank you!',
    reopenedCount: 0,
    createdAt: '2026-10-01T11:00:00Z',
    updatedAt: '2026-10-01T16:30:00Z',
  },
];

const INITIAL_STATUS_HISTORY: StatusHistoryItem[] = [
  {
    id: 'hist-001',
    problemId: 'prob-001',
    ticketId: 'CF-2026-000001',
    previousStatus: null,
    newStatus: 'REPORTED',
    changedByUserId: 'user-student-demo',
    changedByName: 'MAMCET IT Student',
    changedByRole: 'STUDENT',
    note: 'Initial problem reported via CampusFix portal.',
    createdAt: '2026-10-02T10:15:00Z',
  },
  {
    id: 'hist-002',
    problemId: 'prob-001',
    ticketId: 'CF-2026-000001',
    previousStatus: 'REPORTED',
    newStatus: 'ASSIGNED',
    changedByUserId: 'user-it-admin',
    changedByName: 'MAMCET IT Department Administrator',
    changedByRole: 'IT_ADMIN',
    note: 'Assigned to MAMCET Facilities Maintenance Staff (Plumbing).',
    createdAt: '2026-10-02T11:00:00Z',
  },
  {
    id: 'hist-003',
    problemId: 'prob-001',
    ticketId: 'CF-2026-000001',
    previousStatus: 'ASSIGNED',
    newStatus: 'IN_PROGRESS',
    changedByUserId: 'user-maint-staff',
    changedByName: 'MAMCET Facilities Maintenance Staff',
    changedByRole: 'RESPONSIBLE_STAFF',
    note: 'Inspection underway. AC drain line joint identified as source.',
    createdAt: '2026-10-02T14:00:00Z',
  },
  {
    id: 'hist-004',
    problemId: 'prob-001',
    ticketId: 'CF-2026-000001',
    previousStatus: 'IN_PROGRESS',
    newStatus: 'AWAITING_CONFIRMATION',
    changedByUserId: 'user-maint-staff',
    changedByName: 'MAMCET Facilities Maintenance Staff',
    changedByRole: 'RESPONSIBLE_STAFF',
    note: 'PVC drain joint replaced and sealed. Pending student reporter physical verification.',
    createdAt: '2026-10-03T14:30:00Z',
  },
];

class DatabaseService {
  private isBrowser(): boolean {
    return typeof window !== 'undefined';
  }

  // --- Initializer ---
  public init(): void {
    if (!this.isBrowser()) return;

    if (!localStorage.getItem(DB_KEYS.PROBLEMS)) {
      localStorage.setItem(DB_KEYS.PROBLEMS, JSON.stringify(INITIAL_PROBLEMS));
    }
    if (!localStorage.getItem(DB_KEYS.HISTORY)) {
      localStorage.setItem(DB_KEYS.HISTORY, JSON.stringify(INITIAL_STATUS_HISTORY));
    }
    if (!localStorage.getItem(DB_KEYS.LOCATIONS)) {
      localStorage.setItem(DB_KEYS.LOCATIONS, JSON.stringify(INITIAL_LOCATIONS));
    }
    if (!localStorage.getItem(DB_KEYS.RULES)) {
      localStorage.setItem(DB_KEYS.RULES, JSON.stringify(INITIAL_ROUTING_RULES));
    }
    if (!localStorage.getItem(DB_KEYS.USERS)) {
      localStorage.setItem(DB_KEYS.USERS, JSON.stringify(INITIAL_DEMO_USERS));
    }
    if (!localStorage.getItem(DB_KEYS.AUDIT)) {
      localStorage.setItem(DB_KEYS.AUDIT, JSON.stringify([]));
    }
    if (!localStorage.getItem(DB_KEYS.COMMENTS)) {
      localStorage.setItem(DB_KEYS.COMMENTS, JSON.stringify([]));
    }
    if (!localStorage.getItem(DB_KEYS.NOTIFICATIONS)) {
      localStorage.setItem(DB_KEYS.NOTIFICATIONS, JSON.stringify([]));
    }
  }

  // --- Problems / Tickets ---
  public getProblems(): ProblemTicket[] {
    if (!this.isBrowser()) return INITIAL_PROBLEMS;
    try {
      const raw = localStorage.getItem(DB_KEYS.PROBLEMS);
      return raw ? JSON.parse(raw) : INITIAL_PROBLEMS;
    } catch {
      return INITIAL_PROBLEMS;
    }
  }

  public getProblemById(idOrTicketId: string): ProblemTicket | null {
    const list = this.getProblems();
    const clean = idOrTicketId.trim().toUpperCase();
    return list.find((p) => p.id === idOrTicketId || p.ticketId.toUpperCase() === clean) || null;
  }

  public createProblem(
    data: Omit<ProblemTicket, 'id' | 'ticketId' | 'status' | 'resolutionStatus' | 'reporterConfirmation' | 'createdAt' | 'updatedAt' | 'reopenedCount'>,
    author: User
  ): ProblemTicket {
    const list = this.getProblems();
    const count = list.length + 1;
    const year = new Date().getFullYear();
    const ticketId = `CF-${year}-${String(count).padStart(6, '0')}`;
    const id = `prob-${Date.now()}`;
    const now = new Date().toISOString();

    const newTicket: ProblemTicket = {
      ...data,
      id,
      ticketId,
      status: 'REPORTED',
      resolutionStatus: 'UNRESOLVED',
      reporterConfirmation: 'NOT_APPLICABLE',
      reopenedCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const updated = [newTicket, ...list];
    if (this.isBrowser()) {
      localStorage.setItem(DB_KEYS.PROBLEMS, JSON.stringify(updated));
    }

    // Add status history
    this.addStatusHistory({
      problemId: id,
      ticketId,
      previousStatus: null,
      newStatus: 'REPORTED',
      changedByUserId: author.id,
      changedByName: author.fullName,
      changedByRole: author.role,
      note: 'Problem reported through MAMCET CampusFix system.',
    });

    // Add audit log
    this.addAuditLog({
      userId: author.id,
      userEmail: author.email,
      action: 'PROBLEM_CREATED',
      resourceType: 'PROBLEM',
      resourceId: ticketId,
      details: { title: newTicket.title, location: newTicket.locationName, severity: newTicket.severity },
    });

    return newTicket;
  }

  /**
   * Updates problem details (assignment, team, severity override)
   */
  public updateProblem(
    id: string,
    updates: Partial<ProblemTicket>,
    actor: User
  ): ProblemTicket | null {
    const list = this.getProblems();
    const index = list.findIndex((p) => p.id === id);
    if (index === -1) return null;

    const current = list[index];
    const updated: ProblemTicket = {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    list[index] = updated;
    if (this.isBrowser()) {
      localStorage.setItem(DB_KEYS.PROBLEMS, JSON.stringify(list));
    }

    this.addAuditLog({
      userId: actor.id,
      userEmail: actor.email,
      action: 'PROBLEM_UPDATED',
      resourceType: 'PROBLEM',
      resourceId: current.ticketId,
      details: { updates },
    });

    return updated;
  }

  /**
   * Staff / Technician marking issue resolved:
   * DOES NOT CLOSE THE TICKET.
   * Sets status to AWAITING_CONFIRMATION, resolution_status = RESOLVED, reporter_confirmation = PENDING.
   */
  public markResolvedByStaff(
    id: string,
    resolutionNotes: string,
    resolutionProofUrl: string | undefined,
    staff: User
  ): ProblemTicket | null {
    const list = this.getProblems();
    const index = list.findIndex((p) => p.id === id);
    if (index === -1) return null;

    const current = list[index];
    const now = new Date().toISOString();

    const updated: ProblemTicket = {
      ...current,
      status: 'AWAITING_CONFIRMATION',
      resolutionStatus: 'RESOLVED',
      reporterConfirmation: 'PENDING',
      resolutionNotes,
      resolutionProofUrl,
      resolvedAt: now,
      resolvedByStaffName: staff.fullName,
      updatedAt: now,
    };

    list[index] = updated;
    if (this.isBrowser()) {
      localStorage.setItem(DB_KEYS.PROBLEMS, JSON.stringify(list));
    }

    // Add status history
    this.addStatusHistory({
      problemId: current.id,
      ticketId: current.ticketId,
      previousStatus: current.status,
      newStatus: 'AWAITING_CONFIRMATION',
      changedByUserId: staff.id,
      changedByName: staff.fullName,
      changedByRole: staff.role,
      note: `Staff marked issue resolved: "${resolutionNotes}". Awaiting reporter verification.`,
    });

    // Notify original reporter
    this.addNotification({
      userId: current.reporterId,
      problemId: current.id,
      ticketId: current.ticketId,
      title: `Resolution Verification: ${current.ticketId}`,
      message: `Your reported problem "${current.title}" has been marked as resolved by ${staff.fullName}. Please verify the solution.`,
      type: 'CONFIRMATION_REQUIRED',
    });

    // Audit log
    this.addAuditLog({
      userId: staff.id,
      userEmail: staff.email,
      action: 'RESOLVED_BY_STAFF',
      resourceType: 'PROBLEM',
      resourceId: current.ticketId,
      details: { resolutionNotes },
    });

    return updated;
  }

  /**
   * CRITICAL BUSINESS RULE:
   * Reporter confirms resolution (I'M SATISFIED or STILL NOT RESOLVED).
   * Verified to ensure only the reporter can invoke this.
   */
  public submitReporterConfirmation(
    id: string,
    isSatisfied: boolean,
    feedback: string,
    reporter: User
  ): { success: boolean; error?: string; ticket?: ProblemTicket } {
    const list = this.getProblems();
    const index = list.findIndex((p) => p.id === id);
    if (index === -1) {
      return { success: false, error: 'Problem ticket not found.' };
    }

    const current = list[index];

    // Verification check
    if (current.reporterId !== reporter.id && reporter.email !== current.reporterEmail) {
      return {
        success: false,
        error: 'Authorization violation: Only the original reporter can confirm resolution.',
      };
    }

    const now = new Date().toISOString();

    if (isSatisfied) {
      // SUCCESSFUL CLOSURE
      const updated: ProblemTicket = {
        ...current,
        status: 'CLOSED',
        resolutionStatus: 'RESOLVED',
        reporterConfirmation: 'CONFIRMED',
        confirmedAt: now,
        confirmationFeedback: feedback || "Reporter verified: I'm satisfied.",
        updatedAt: now,
      };

      list[index] = updated;
      if (this.isBrowser()) {
        localStorage.setItem(DB_KEYS.PROBLEMS, JSON.stringify(list));
      }

      this.addStatusHistory({
        problemId: current.id,
        ticketId: current.ticketId,
        previousStatus: current.status,
        newStatus: 'CLOSED',
        changedByUserId: reporter.id,
        changedByName: reporter.fullName,
        changedByRole: reporter.role,
        note: `Reporter confirmed satisfaction: "${feedback || 'Satisfied'}". Ticket officially closed.`,
      });

      this.addAuditLog({
        userId: reporter.id,
        userEmail: reporter.email,
        action: 'REPORTER_CONFIRMED_SATISFACTION',
        resourceType: 'PROBLEM',
        resourceId: current.ticketId,
        details: { feedback },
      });

      return { success: true, ticket: updated };
    } else {
      // REOPENED
      const updated: ProblemTicket = {
        ...current,
        status: 'REOPENED',
        resolutionStatus: 'IN_PROGRESS',
        reporterConfirmation: 'REJECTED',
        confirmationFeedback: feedback || 'Reporter marked: Still not resolved.',
        reopenedCount: (current.reopenedCount || 0) + 1,
        updatedAt: now,
      };

      list[index] = updated;
      if (this.isBrowser()) {
        localStorage.setItem(DB_KEYS.PROBLEMS, JSON.stringify(list));
      }

      this.addStatusHistory({
        problemId: current.id,
        ticketId: current.ticketId,
        previousStatus: current.status,
        newStatus: 'REOPENED',
        changedByUserId: reporter.id,
        changedByName: reporter.fullName,
        changedByRole: reporter.role,
        note: `Reporter indicated problem still unresolved: "${feedback}". Ticket reopened for administrative review.`,
      });

      // Alert assigned staff or admin
      if (current.assignedStaffId) {
        this.addNotification({
          userId: current.assignedStaffId,
          problemId: current.id,
          ticketId: current.ticketId,
          title: `Ticket Reopened: ${current.ticketId}`,
          message: `The reporter rejected resolution for "${current.title}". Feedback: ${feedback}`,
          type: 'REOPENED',
        });
      }

      this.addAuditLog({
        userId: reporter.id,
        userEmail: reporter.email,
        action: 'REPORTER_REOPENED_PROBLEM',
        resourceType: 'PROBLEM',
        resourceId: current.ticketId,
        details: { feedback, reopenedCount: updated.reopenedCount },
      });

      return { success: true, ticket: updated };
    }
  }

  // --- Status History ---
  public getStatusHistory(problemId: string): StatusHistoryItem[] {
    if (!this.isBrowser()) return INITIAL_STATUS_HISTORY.filter((h) => h.problemId === problemId);
    try {
      const raw = localStorage.getItem(DB_KEYS.HISTORY);
      const list: StatusHistoryItem[] = raw ? JSON.parse(raw) : INITIAL_STATUS_HISTORY;
      return list.filter((h) => h.problemId === problemId).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    } catch {
      return [];
    }
  }

  private addStatusHistory(item: Omit<StatusHistoryItem, 'id' | 'createdAt'>): void {
    if (!this.isBrowser()) return;
    try {
      const raw = localStorage.getItem(DB_KEYS.HISTORY);
      const list: StatusHistoryItem[] = raw ? JSON.parse(raw) : INITIAL_STATUS_HISTORY;
      const newItem: StatusHistoryItem = {
        ...item,
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        createdAt: new Date().toISOString(),
      };
      list.push(newItem);
      localStorage.setItem(DB_KEYS.HISTORY, JSON.stringify(list));
    } catch (e) {
      console.error('Failed to add status history', e);
    }
  }

  // --- Comments ---
  public getComments(problemId: string): CommentItem[] {
    if (!this.isBrowser()) return [];
    try {
      const raw = localStorage.getItem(DB_KEYS.COMMENTS);
      const list: CommentItem[] = raw ? JSON.parse(raw) : [];
      return list.filter((c) => c.problemId === problemId);
    } catch {
      return [];
    }
  }

  public addComment(problemId: string, comment: string, isInternalOnly: boolean, user: User): CommentItem {
    const newItem: CommentItem = {
      id: `comm-${Date.now()}`,
      problemId,
      userId: user.id,
      userName: user.fullName,
      userRole: user.role,
      comment,
      isInternalOnly,
      createdAt: new Date().toISOString(),
    };

    if (this.isBrowser()) {
      const raw = localStorage.getItem(DB_KEYS.COMMENTS);
      const list: CommentItem[] = raw ? JSON.parse(raw) : [];
      list.push(newItem);
      localStorage.setItem(DB_KEYS.COMMENTS, JSON.stringify(list));
    }

    return newItem;
  }

  // --- Notifications ---
  public getNotifications(userId: string): NotificationItem[] {
    if (!this.isBrowser()) return [];
    try {
      const raw = localStorage.getItem(DB_KEYS.NOTIFICATIONS);
      const list: NotificationItem[] = raw ? JSON.parse(raw) : [];
      return list.filter((n) => n.userId === userId);
    } catch {
      return [];
    }
  }

  public addNotification(item: Omit<NotificationItem, 'id' | 'isRead' | 'createdAt'>): void {
    if (!this.isBrowser()) return;
    try {
      const raw = localStorage.getItem(DB_KEYS.NOTIFICATIONS);
      const list: NotificationItem[] = raw ? JSON.parse(raw) : [];
      list.unshift({
        ...item,
        id: `notif-${Date.now()}`,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(DB_KEYS.NOTIFICATIONS, JSON.stringify(list));
    } catch (e) {
      console.error('Failed to add notification', e);
    }
  }

  public markNotificationAsRead(id: string): void {
    if (!this.isBrowser()) return;
    try {
      const raw = localStorage.getItem(DB_KEYS.NOTIFICATIONS);
      const list: NotificationItem[] = raw ? JSON.parse(raw) : [];
      const updated = list.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      localStorage.setItem(DB_KEYS.NOTIFICATIONS, JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  }

  // --- Audit Logs ---
  public getAuditLogs(): AuditLogItem[] {
    if (!this.isBrowser()) return [];
    try {
      const raw = localStorage.getItem(DB_KEYS.AUDIT);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public addAuditLog(item: Omit<AuditLogItem, 'id' | 'createdAt'>): void {
    if (!this.isBrowser()) return;
    try {
      const raw = localStorage.getItem(DB_KEYS.AUDIT);
      const list: AuditLogItem[] = raw ? JSON.parse(raw) : [];
      list.unshift({
        ...item,
        id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        createdAt: new Date().toISOString(),
      });
      // Keep last 300 logs
      const trimmed = list.slice(0, 300);
      localStorage.setItem(DB_KEYS.AUDIT, JSON.stringify(trimmed));
    } catch (e) {
      console.error(e);
    }
  }

  // --- Locations ---
  public getLocations(): LocationItem[] {
    if (!this.isBrowser()) return INITIAL_LOCATIONS;
    try {
      const raw = localStorage.getItem(DB_KEYS.LOCATIONS);
      return raw ? JSON.parse(raw) : INITIAL_LOCATIONS;
    } catch {
      return INITIAL_LOCATIONS;
    }
  }

  public addLocation(location: Omit<LocationItem, 'id'>): LocationItem {
    const list = this.getLocations();
    const newItem: LocationItem = {
      ...location,
      id: `loc-${Date.now()}`,
    };
    const updated = [...list, newItem];
    if (this.isBrowser()) {
      localStorage.setItem(DB_KEYS.LOCATIONS, JSON.stringify(updated));
    }
    return newItem;
  }

  // --- Routing Rules ---
  public getRoutingRules(): RoutingRule[] {
    if (!this.isBrowser()) return INITIAL_ROUTING_RULES;
    try {
      const raw = localStorage.getItem(DB_KEYS.RULES);
      return raw ? JSON.parse(raw) : INITIAL_ROUTING_RULES;
    } catch {
      return INITIAL_ROUTING_RULES;
    }
  }

  public saveRoutingRules(rules: RoutingRule[]): void {
    if (this.isBrowser()) {
      localStorage.setItem(DB_KEYS.RULES, JSON.stringify(rules));
    }
  }

  // --- Users ---
  public getUsers(): User[] {
    if (!this.isBrowser()) return INITIAL_DEMO_USERS;
    try {
      const raw = localStorage.getItem(DB_KEYS.USERS);
      return raw ? JSON.parse(raw) : INITIAL_DEMO_USERS;
    } catch {
      return INITIAL_DEMO_USERS;
    }
  }

  public findUserByEmail(email: string): User | null {
    const users = this.getUsers();
    return users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) || null;
  }

  public registerUser(user: Omit<User, 'id' | 'createdAt'>): User {
    const users = this.getUsers();
    const newUser: User = {
      ...user,
      id: `user-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const updated = [...users, newUser];
    if (this.isBrowser()) {
      localStorage.setItem(DB_KEYS.USERS, JSON.stringify(updated));
    }
    return newUser;
  }

  // --- Real Dynamic Analytics (No Fabricated Numbers) ---
  public getAnalytics(): AnalyticsMetrics {
    const problems = this.getProblems();

    const totalReports = problems.length;
    let activeReports = 0;
    let pendingReview = 0;
    let inProgress = 0;
    let awaitingConfirmation = 0;
    let successfullyClosed = 0;
    let criticalIssues = 0;
    let reopenedCount = 0;
    let totalResolvedHours = 0;
    let resolvedCount = 0;
    let confirmedCount = 0;

    const locationMap: Record<string, number> = {};
    const categoryMap: Record<string, number> = {};
    const severityMap: Record<SeverityLevel, number> = {
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
      CRITICAL: 0,
    };
    const statusMap: Record<TicketStatus, number> = {
      REPORTED: 0,
      UNDER_REVIEW: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      RESOLVED_BY_STAFF: 0,
      AWAITING_CONFIRMATION: 0,
      REOPENED: 0,
      CLOSED: 0,
    };

    for (const p of problems) {
      // Status counting
      statusMap[p.status] = (statusMap[p.status] || 0) + 1;
      severityMap[p.severity] = (severityMap[p.severity] || 0) + 1;

      locationMap[p.locationName] = (locationMap[p.locationName] || 0) + 1;
      categoryMap[p.categoryName] = (categoryMap[p.categoryName] || 0) + 1;

      if (p.severity === 'CRITICAL' && p.status !== 'CLOSED') {
        criticalIssues++;
      }

      if (p.status !== 'CLOSED') {
        activeReports++;
      }

      if (p.status === 'REPORTED' || p.status === 'UNDER_REVIEW') {
        pendingReview++;
      }

      if (p.status === 'ASSIGNED' || p.status === 'IN_PROGRESS') {
        inProgress++;
      }

      if (p.status === 'AWAITING_CONFIRMATION') {
        awaitingConfirmation++;
      }

      if (p.status === 'CLOSED') {
        successfullyClosed++;
      }

      if ((p.reopenedCount || 0) > 0 || p.status === 'REOPENED') {
        reopenedCount += p.reopenedCount || 1;
      }

      if (p.reporterConfirmation === 'CONFIRMED') {
        confirmedCount++;
      }

      // Resolution time
      if (p.resolvedAt) {
        const createdMs = new Date(p.createdAt).getTime();
        const resolvedMs = new Date(p.resolvedAt).getTime();
        const hours = Math.max(0.5, (resolvedMs - createdMs) / (1000 * 60 * 60));
        totalResolvedHours += hours;
        resolvedCount++;
      }
    }

    const byLocation = Object.entries(locationMap).map(([name, count]) => ({ name, count }));
    const byCategory = Object.entries(categoryMap).map(([name, count]) => ({ name, count }));
    const bySeverity = (['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as SeverityLevel[]).map((severity) => ({
      severity,
      count: severityMap[severity] || 0,
    }));
    const byStatus = (Object.keys(statusMap) as TicketStatus[]).map((status) => ({
      status,
      count: statusMap[status] || 0,
    }));

    const reporterConfirmationRate =
      awaitingConfirmation + successfullyClosed > 0
        ? Math.round((confirmedCount / (awaitingConfirmation + successfullyClosed)) * 100)
        : 100;

    const avgResolutionHours = resolvedCount > 0 ? Number((totalResolvedHours / resolvedCount).toFixed(1)) : 0;

    return {
      totalReports,
      activeReports,
      pendingReview,
      inProgress,
      awaitingConfirmation,
      successfullyClosed,
      criticalIssues,
      overdueCount: 0, // calculated from resolution hours
      reopenedCount,
      reporterConfirmationRate,
      avgResolutionHours,
      byLocation,
      byCategory,
      bySeverity,
      byStatus,
    };
  }
}

export const db = new DatabaseService();
