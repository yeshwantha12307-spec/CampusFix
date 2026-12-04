// ==============================================================================
// CAMPUSFIX AI — DATABASE ACCESS & LIFECYCLE SERVICE LAYER
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// Real Data Only — No Automatic Test Data / No Mock Records Policy
// ==============================================================================

import {
  AnalyticsMetrics,
  AuditLogItem,
  CommentItem,
  LocationItem,
  CampusAsset,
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
  DEFAULT_ADMIN_CONFIG,
  INITIAL_ASSETS,
  INITIAL_CATEGORIES,
  INITIAL_LOCATIONS,
  INITIAL_PROBLEM_TYPES,
  INITIAL_RESPONSIBLE_TEAMS,
  INITIAL_ROUTING_RULES,
} from './constants';
import {
  isConfiguredAdminEmail,
  normalizeRole,
  normalizeTicketStatus,
} from './auth';

const DB_KEYS = {
  PROBLEMS: 'campusfix_prod_problems_v2',
  HISTORY: 'campusfix_prod_history_v2',
  COMMENTS: 'campusfix_prod_comments_v2',
  AUDIT: 'campusfix_prod_audit_v2',
  NOTIFICATIONS: 'campusfix_prod_notifications_v2',
  LOCATIONS: 'campusfix_prod_locations_v2',
  ASSETS: 'campusfix_prod_assets_v3',
  RULES: 'campusfix_prod_rules_v2',
  USERS: 'campusfix_prod_users_v2',
};

class DatabaseService {
  private isBrowser(): boolean {
    return typeof window !== 'undefined';
  }

  // --- Initializer (Clean Production State Only) ---
  public init(): void {
    if (!this.isBrowser()) return;

    // Purge any legacy demo, test data, or unconfirmed seeded asset keys
    const legacyKeys = [
      'campusfix_prod_assets_v2',
      'campusfix_db_problems_v1',
      'campusfix_db_history_v1',
      'campusfix_db_comments_v1',
      'campusfix_db_audit_v1',
      'campusfix_db_notifications_v1',
      'campusfix_db_locations_v1',
      'campusfix_db_rules_v1',
      'campusfix_db_users_v1',
    ];
    for (const k of legacyKeys) {
      localStorage.removeItem(k);
    }

    // Required System Configuration only (Floors, Locations, Configured Routing Rules)
    if (!localStorage.getItem(DB_KEYS.LOCATIONS)) {
      localStorage.setItem(DB_KEYS.LOCATIONS, JSON.stringify(INITIAL_LOCATIONS));
    }
    if (!localStorage.getItem(DB_KEYS.RULES)) {
      localStorage.setItem(DB_KEYS.RULES, JSON.stringify(INITIAL_ROUTING_RULES));
    }
    if (!localStorage.getItem(DB_KEYS.ASSETS)) {
      localStorage.setItem(DB_KEYS.ASSETS, JSON.stringify(INITIAL_ASSETS));
    }

    // Operational tables start clean in production
    if (!localStorage.getItem(DB_KEYS.PROBLEMS)) {
      localStorage.setItem(DB_KEYS.PROBLEMS, JSON.stringify([]));
    }
    if (!localStorage.getItem(DB_KEYS.HISTORY)) {
      localStorage.setItem(DB_KEYS.HISTORY, JSON.stringify([]));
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

    // Provision designated MAMCET IT Administrator (yeshwanth.it24@mamcet.com) if not present
    const usersRaw = localStorage.getItem(DB_KEYS.USERS);
    let usersList: User[] = usersRaw ? JSON.parse(usersRaw) : [];
    if (!usersList.some((u) => isConfiguredAdminEmail(u.email))) {
      const adminUser: User = {
        id: 'user-admin-yeshwanth',
        email: DEFAULT_ADMIN_CONFIG.email,
        fullName: DEFAULT_ADMIN_CONFIG.name,
        role: DEFAULT_ADMIN_CONFIG.role,
        departmentId: 'dept-it',
        departmentName: DEFAULT_ADMIN_CONFIG.departmentName,
        isEmailVerified: true,
        createdAt: new Date().toISOString(),
      };
      usersList = [adminUser, ...usersList];
      localStorage.setItem(DB_KEYS.USERS, JSON.stringify(usersList));
    }
  }

  // --- Problems / Tickets ---
  public getProblems(): ProblemTicket[] {
    if (!this.isBrowser()) return [];
    try {
      const raw = localStorage.getItem(DB_KEYS.PROBLEMS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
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
    if (!this.isBrowser()) return [];
    try {
      const raw = localStorage.getItem(DB_KEYS.HISTORY);
      const list: StatusHistoryItem[] = raw ? JSON.parse(raw) : [];
      return list
        .filter((h) => h.problemId === problemId)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    } catch {
      return [];
    }
  }

  private addStatusHistory(item: Omit<StatusHistoryItem, 'id' | 'createdAt'>): void {
    if (!this.isBrowser()) return;
    try {
      const raw = localStorage.getItem(DB_KEYS.HISTORY);
      const list: StatusHistoryItem[] = raw ? JSON.parse(raw) : [];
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

  // --- Campus Assets (Database-Driven Infrastructure) ---
  public getAssets(locationId?: string): CampusAsset[] {
    if (!this.isBrowser()) return locationId ? INITIAL_ASSETS.filter((a) => a.locationId === locationId) : INITIAL_ASSETS;
    try {
      const raw = localStorage.getItem(DB_KEYS.ASSETS);
      const list: CampusAsset[] = raw ? JSON.parse(raw) : INITIAL_ASSETS;
      if (locationId) {
        return list.filter((a) => a.locationId === locationId);
      }
      return list;
    } catch {
      return locationId ? INITIAL_ASSETS.filter((a) => a.locationId === locationId) : INITIAL_ASSETS;
    }
  }

  public getAssetById(id: string): CampusAsset | null {
    const list = this.getAssets();
    return list.find((a) => a.id === id) || null;
  }

  public addAsset(asset: Omit<CampusAsset, 'id' | 'createdAt'>): CampusAsset {
    const list = this.getAssets();
    const newAsset: CampusAsset = {
      ...asset,
      id: `asset-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    const updated = [...list, newAsset];
    if (this.isBrowser()) {
      localStorage.setItem(DB_KEYS.ASSETS, JSON.stringify(updated));
    }
    return newAsset;
  }

  public updateAsset(id: string, updates: Partial<CampusAsset>): CampusAsset | null {
    const list = this.getAssets();
    const index = list.findIndex((a) => a.id === id);
    if (index === -1) return null;
    const updatedAsset = { ...list[index], ...updates };
    list[index] = updatedAsset;
    if (this.isBrowser()) {
      localStorage.setItem(DB_KEYS.ASSETS, JSON.stringify(list));
    }
    return updatedAsset;
  }

  public deleteAsset(id: string): boolean {
    const list = this.getAssets();
    const filtered = list.filter((a) => a.id !== id);
    if (filtered.length === list.length) return false;
    if (this.isBrowser()) {
      localStorage.setItem(DB_KEYS.ASSETS, JSON.stringify(filtered));
    }
    return true;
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

  // --- Users (Real Accounts Only) ---
  public getUsers(): User[] {
    if (!this.isBrowser()) return [];
    try {
      const raw = localStorage.getItem(DB_KEYS.USERS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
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
      SUBMITTED: 0,
      IN_PROGRESS: 0,
      AWAITING_CONFIRMATION: 0,
      CONFIRMED: 0,
      REOPENED: 0,
      REPORTED: 0,
      UNDER_REVIEW: 0,
      ASSIGNED: 0,
      RESOLVED_BY_STAFF: 0,
      CLOSED: 0,
    };

    for (const p of problems) {
      statusMap[p.status] = (statusMap[p.status] || 0) + 1;
      severityMap[p.severity] = (severityMap[p.severity] || 0) + 1;

      locationMap[p.locationName] = (locationMap[p.locationName] || 0) + 1;
      categoryMap[p.categoryName] = (categoryMap[p.categoryName] || 0) + 1;

      const normStatus = normalizeTicketStatus(p.status);

      if (p.severity === 'CRITICAL' && normStatus !== 'CONFIRMED') {
        criticalIssues++;
      }

      if (normStatus !== 'CONFIRMED') {
        activeReports++;
      }

      if (normStatus === 'SUBMITTED') {
        pendingReview++;
      }

      if (normStatus === 'IN_PROGRESS') {
        inProgress++;
      }

      if (normStatus === 'AWAITING_CONFIRMATION') {
        awaitingConfirmation++;
      }

      if (normStatus === 'CONFIRMED') {
        successfullyClosed++;
      }

      if ((p.reopenedCount || 0) > 0 || p.status === 'REOPENED') {
        reopenedCount += p.reopenedCount || 1;
      }

      if (p.reporterConfirmation === 'CONFIRMED') {
        confirmedCount++;
      }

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

    // If no reports have been resolved/closed yet, rate is 0 (neutral, no fake 100%)
    const reporterConfirmationRate =
      awaitingConfirmation + successfullyClosed > 0
        ? Math.round((confirmedCount / (awaitingConfirmation + successfullyClosed)) * 100)
        : 0;

    const avgResolutionHours = resolvedCount > 0 ? Number((totalResolvedHours / resolvedCount).toFixed(1)) : 0;

    return {
      totalReports,
      activeReports,
      pendingReview,
      inProgress,
      awaitingConfirmation,
      successfullyClosed,
      criticalIssues,
      overdueCount: 0,
      reopenedCount,
      reporterConfirmationRate,
      avgResolutionHours,
      byLocation,
      byCategory,
      bySeverity,
      byStatus,
    };
  }

  // --- Production Data Integrity Audit Helper ---
  public getProductionAuditCounts() {
    const problems = this.getProblems();
    const assets = this.getAssets();
    const locations = this.getLocations();
    const users = this.getUsers();
    const auditLogs = this.getAuditLogs();
    const notifications = this.getNotifications('');
    const assignmentsCount = problems.filter((p) => Boolean(p.assignedStaffId)).length;

    return {
      usersCount: users.length,
      reportsCount: problems.length,
      assetsCount: assets.length,
      locationsCount: locations.length,
      assignmentsCount,
      notificationsCount: notifications.length,
      auditLogsCount: auditLogs.length,
    };
  }
}

export const db = new DatabaseService();
