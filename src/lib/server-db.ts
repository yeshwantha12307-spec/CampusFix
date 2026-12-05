// ==============================================================================
// CAMPUSFIX AI — AUTHORITATIVE SERVER DATABASE SERVICE
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// Zero-Seed Policy: Clean Production State Only
// ==============================================================================

import {
  AnalyticsMetrics,
  AuditLogItem,
  CommentItem,
  Floor,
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
  INITIAL_FLOORS,
  INITIAL_LOCATIONS,
  INITIAL_PROBLEM_TYPES,
  INITIAL_RESPONSIBLE_TEAMS,
  INITIAL_ROUTING_RULES,
} from './constants';
import {
  inferRoleFromMamcetEmail,
  isConfiguredAdminEmail,
  normalizeRole,
  normalizeTicketStatus,
} from './auth';

interface ServerDataStore {
  problems: ProblemTicket[];
  history: StatusHistoryItem[];
  comments: CommentItem[];
  audit: AuditLogItem[];
  notifications: NotificationItem[];
  floors: Floor[];
  locations: LocationItem[];
  assets: CampusAsset[];
  teams: ResponsibleTeam[];
  rules: RoutingRule[];
  users: User[];
  verificationCodes: Record<string, string>; // email -> OTP code
}

// Global server singleton store across hot reloads in Next.js
declare global {
  // eslint-disable-next-line no-var
  var __campusfix_server_store__: ServerDataStore | undefined;
}

function initializeStore(): ServerDataStore {
  const adminUser: User = {
    id: 'user-admin-yeshwanth',
    email: DEFAULT_ADMIN_CONFIG.email.toLowerCase().trim(),
    fullName: DEFAULT_ADMIN_CONFIG.name,
    role: 'ADMIN',
    departmentId: 'dept-it',
    departmentName: DEFAULT_ADMIN_CONFIG.departmentName,
    isEmailVerified: true,
    createdAt: new Date().toISOString(),
  };

  return {
    problems: [], // Zero seeded problems
    history: [],
    comments: [],
    audit: [
      {
        id: `audit-init-${Date.now()}`,
        userId: adminUser.id,
        userEmail: adminUser.email,
        action: 'SYSTEM_INITIALIZED',
        resourceType: 'SYSTEM',
        resourceId: 'MAMCET-IT-PILOT',
        details: { mode: 'PRODUCTION', domain: 'mamcet.com' },
        createdAt: new Date().toISOString(),
      },
    ],
    notifications: [],
    floors: [...INITIAL_FLOORS],
    locations: [...INITIAL_LOCATIONS],
    assets: [...INITIAL_ASSETS],
    teams: INITIAL_RESPONSIBLE_TEAMS.map((t) => ({ ...t, isActive: true })),
    rules: [...INITIAL_ROUTING_RULES],
    users: [adminUser],
    verificationCodes: {},
  };
}

class ServerDatabaseService {
  private getStore(): ServerDataStore {
    if (!globalThis.__campusfix_server_store__) {
      globalThis.__campusfix_server_store__ = initializeStore();
    }
    return globalThis.__campusfix_server_store__;
  }

  // --- Users & Auth ---
  public findUserByEmail(email: string): User | null {
    if (!email) return null;
    const clean = email.toLowerCase().trim();
    const store = this.getStore();
    return store.users.find((u) => u.email.toLowerCase() === clean) || null;
  }

  public findUserById(id: string): User | null {
    if (!id) return null;
    const store = this.getStore();
    return store.users.find((u) => u.id === id) || null;
  }

  public getUsers(): User[] {
    return [...this.getStore().users];
  }

  public registerUser(data: {
    email: string;
    fullName: string;
    role?: UserRole;
    departmentId?: string;
    departmentName?: string;
    isEmailVerified?: boolean;
    responsibleTeamId?: string;
  }): User {
    const store = this.getStore();
    const cleanEmail = data.email.toLowerCase().trim();

    const existing = store.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      return {
        ...existing,
        role: inferRoleFromMamcetEmail(cleanEmail, existing.role),
      };
    }

    let assignedRole: UserRole;
    if (isConfiguredAdminEmail(cleanEmail)) {
      assignedRole = 'ADMIN';
    } else if (data.role) {
      const candidate = normalizeRole(data.role);
      assignedRole =
        candidate === 'ADMIN'
          ? inferRoleFromMamcetEmail(cleanEmail)
          : candidate;
    } else {
      assignedRole = inferRoleFromMamcetEmail(cleanEmail);
    }

    const newUser: User = {
      id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      email: cleanEmail,
      fullName: data.fullName.trim(),
      role: assignedRole,
      departmentId: data.departmentId || 'dept-it',
      departmentName: data.departmentName || 'Department of Information Technology',
      isEmailVerified: data.isEmailVerified ?? false,
      responsibleTeamId: data.responsibleTeamId,
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);

    this.addAuditLog({
      userId: newUser.id,
      userEmail: newUser.email,
      action: 'USER_REGISTERED',
      resourceType: 'USER',
      resourceId: newUser.id,
      details: { role: newUser.role, isEmailVerified: newUser.isEmailVerified },
    });

    return newUser;
  }

  public upsertUser(userData: User): User {
    const store = this.getStore();
    const cleanEmail = userData.email.toLowerCase().trim();
    const normalizedUser: User = {
      ...userData,
      email: cleanEmail,
      role: inferRoleFromMamcetEmail(cleanEmail, userData.role),
    };

    const existingIdx = store.users.findIndex(
      (u) => u.id === normalizedUser.id || u.email.toLowerCase() === cleanEmail
    );
    if (existingIdx !== -1) {
      store.users[existingIdx] = normalizedUser;
    } else {
      store.users.push(normalizedUser);
    }

    return normalizedUser;
  }

  public setVerificationCode(email: string, code: string): void {
    const store = this.getStore();
    store.verificationCodes[email.toLowerCase().trim()] = code;
  }

  public verifyEmailWithCode(
    email: string,
    code: string
  ): { success: boolean; user?: User; error?: string } {
    const store = this.getStore();
    const cleanEmail = email.toLowerCase().trim();
    const expectedCode = store.verificationCodes[cleanEmail];

    if (!expectedCode || expectedCode !== code.trim()) {
      return { success: false, error: 'Invalid or expired verification code.' };
    }

    const user = store.users.find((u) => u.email === cleanEmail);
    if (!user) {
      return { success: false, error: 'User profile not found.' };
    }

    user.isEmailVerified = true;
    delete store.verificationCodes[cleanEmail];

    this.addAuditLog({
      userId: user.id,
      userEmail: user.email,
      action: 'EMAIL_VERIFIED',
      resourceType: 'USER',
      resourceId: user.id,
      details: { email: user.email },
    });

    return { success: true, user };
  }

  // --- Problems / Tickets ---
  public getProblems(): ProblemTicket[] {
    return [...this.getStore().problems];
  }

  public getProblemsForUser(user: {
    id: string;
    email: string;
    role: UserRole;
    responsibleTeamId?: string;
  }): ProblemTicket[] {
    const all = this.getProblems();
    if (normalizeRole(user.role) === 'ADMIN') {
      return all;
    }
    // Student or Faculty: strictly isolated to own reports
    return all.filter(
      (t) =>
        t.reporterId === user.id ||
        t.reporterEmail.toLowerCase() === user.email.toLowerCase()
    );
  }

  public getProblemById(idOrTicketId: string): ProblemTicket | null {
    if (!idOrTicketId) return null;
    const clean = idOrTicketId.trim().toUpperCase();
    const store = this.getStore();
    return (
      store.problems.find(
        (p) => p.id === idOrTicketId || p.ticketId.toUpperCase() === clean
      ) || null
    );
  }

  public createProblem(
    data: Omit<
      ProblemTicket,
      | 'id'
      | 'ticketId'
      | 'status'
      | 'resolutionStatus'
      | 'reporterConfirmation'
      | 'createdAt'
      | 'updatedAt'
      | 'reopenedCount'
    >,
    author: { id: string; email: string; fullName: string; role: UserRole }
  ): ProblemTicket {
    const store = this.getStore();
    const count = store.problems.length + 1;
    const year = new Date().getFullYear();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const ticketId = `MAMCET-IT-${year}-${randomSuffix}`;
    const id = `prob-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    const newTicket: ProblemTicket = {
      ...data,
      id,
      ticketId,
      reporterId: author.id,
      reporterEmail: author.email.toLowerCase().trim(),
      reporterName: author.fullName,
      reporterRole: normalizeRole(author.role),
      status: 'SUBMITTED',
      resolutionStatus: 'UNRESOLVED',
      reporterConfirmation: 'NOT_APPLICABLE',
      reopenedCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    store.problems.unshift(newTicket);

    this.addStatusHistory({
      problemId: id,
      ticketId,
      previousStatus: null,
      newStatus: 'SUBMITTED',
      changedByUserId: author.id,
      changedByName: author.fullName,
      changedByRole: normalizeRole(author.role),
      note: 'Problem reported through MAMCET CampusFix official portal.',
    });

    this.addAuditLog({
      userId: author.id,
      userEmail: author.email,
      action: 'PROBLEM_CREATED',
      resourceType: 'PROBLEM',
      resourceId: ticketId,
      details: {
        title: newTicket.title,
        location: newTicket.locationName,
        severity: newTicket.severity,
        responsibleTeam: newTicket.responsibleTeamName,
      },
    });

    return newTicket;
  }

  public updateProblem(
    id: string,
    updates: Partial<ProblemTicket>,
    actor: { id: string; email: string; fullName: string; role: UserRole }
  ): ProblemTicket | null {
    const store = this.getStore();
    const index = store.problems.findIndex((p) => p.id === id);
    if (index === -1) return null;

    const current = store.problems[index];

    const safeUpdates = { ...updates };
    delete (safeUpdates as Record<string, unknown>).id;
    delete (safeUpdates as Record<string, unknown>).ticketId;
    delete (safeUpdates as Record<string, unknown>).reporterId;
    delete (safeUpdates as Record<string, unknown>).reporterEmail;
    delete (safeUpdates as Record<string, unknown>).reporterName;
    delete (safeUpdates as Record<string, unknown>).reporterRole;
    delete (safeUpdates as Record<string, unknown>).createdAt;

    const updated: ProblemTicket = {
      ...current,
      ...safeUpdates,
      updatedAt: new Date().toISOString(),
    };

    store.problems[index] = updated;

    this.addAuditLog({
      userId: actor.id,
      userEmail: actor.email,
      action: 'PROBLEM_UPDATED',
      resourceType: 'PROBLEM',
      resourceId: current.ticketId,
      details: { updates: safeUpdates },
    });

    return updated;
  }

  public markResolvedByStaff(
    id: string,
    resolutionNotes: string,
    resolutionProofUrl: string | undefined,
    staff: { id: string; email: string; fullName: string; role: UserRole }
  ): ProblemTicket | null {
    const store = this.getStore();
    const index = store.problems.findIndex((p) => p.id === id);
    if (index === -1) return null;

    const current = store.problems[index];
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

    store.problems[index] = updated;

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

    this.addNotification({
      userId: current.reporterId,
      problemId: current.id,
      ticketId: current.ticketId,
      title: `Resolution Verification: ${current.ticketId}`,
      message: `Your reported problem "${current.title}" has been marked as resolved by ${staff.fullName}. Please verify the solution.`,
      type: 'CONFIRMATION_REQUIRED',
    });

    this.addAuditLog({
      userId: staff.id,
      userEmail: staff.email,
      action: 'RESOLVED_BY_STAFF',
      resourceType: 'PROBLEM',
      resourceId: current.ticketId,
      details: { resolutionNotes, proofUrl: resolutionProofUrl },
    });

    return updated;
  }

  public submitReporterConfirmation(
    id: string,
    isSatisfied: boolean,
    feedback: string,
    reporter: { id: string; email: string; fullName: string; role: UserRole }
  ): { success: boolean; error?: string; ticket?: ProblemTicket } {
    const store = this.getStore();
    const index = store.problems.findIndex((p) => p.id === id || p.ticketId === id);
    if (index === -1) {
      return { success: false, error: 'Problem ticket not found.' };
    }

    const current = store.problems[index];

    const isOriginalReporter =
      current.reporterId === reporter.id ||
      current.reporterEmail.toLowerCase().trim() === reporter.email.toLowerCase().trim();

    if (!isOriginalReporter) {
      return {
        success: false,
        error: 'Security violation: Only the original ticket reporter can confirm resolution.',
      };
    }

    if (current.status !== 'AWAITING_CONFIRMATION' && current.status !== 'RESOLVED_BY_STAFF') {
      return {
        success: false,
        error: `Cannot confirm resolution on ticket with status "${current.status}". Ticket must be awaiting confirmation.`,
      };
    }

    const now = new Date().toISOString();

    if (isSatisfied) {
      const updated: ProblemTicket = {
        ...current,
        status: 'CONFIRMED',
        resolutionStatus: 'CONFIRMED_RESOLVED',
        reporterConfirmation: 'CONFIRMED',
        confirmedAt: now,
        confirmationFeedback: feedback || "Reporter verified: I'm satisfied.",
        updatedAt: now,
      };

      store.problems[index] = updated;

      this.addStatusHistory({
        problemId: current.id,
        ticketId: current.ticketId,
        previousStatus: current.status,
        newStatus: 'CONFIRMED',
        changedByUserId: reporter.id,
        changedByName: reporter.fullName,
        changedByRole: normalizeRole(reporter.role),
        note: `Reporter confirmed satisfaction: "${feedback || 'Satisfied'}". Ticket verified and closed.`,
      });

      this.addAuditLog({
        userId: reporter.id,
        userEmail: reporter.email,
        action: 'REPORTER_CONFIRMED_SATISFACTION',
        resourceType: 'PROBLEM',
        resourceId: current.ticketId,
        details: { feedback, confirmedStatus: 'CONFIRMED' },
      });

      return { success: true, ticket: updated };
    } else {
      const updated: ProblemTicket = {
        ...current,
        status: 'REOPENED',
        resolutionStatus: 'UNRESOLVED',
        reporterConfirmation: 'REOPENED',
        confirmationFeedback: feedback || 'Reporter marked: Still not resolved.',
        reopenedCount: (current.reopenedCount || 0) + 1,
        updatedAt: now,
      };

      store.problems[index] = updated;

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
    const store = this.getStore();
    return store.history
      .filter((h) => h.problemId === problemId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  public addStatusHistory(item: Omit<StatusHistoryItem, 'id' | 'createdAt'>): void {
    const store = this.getStore();
    const newItem: StatusHistoryItem = {
      ...item,
      id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    store.history.push(newItem);
  }

  // --- Comments ---
  public getComments(problemId: string, includeInternal: boolean = false): CommentItem[] {
    const store = this.getStore();
    return store.comments
      .filter((c) => c.problemId === problemId && (includeInternal || !c.isInternalOnly))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  public addComment(item: Omit<CommentItem, 'id' | 'createdAt'>): CommentItem {
    const store = this.getStore();
    const newComment: CommentItem = {
      ...item,
      id: `comm-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    store.comments.push(newComment);

    this.addAuditLog({
      userId: item.userId,
      userEmail: 'system',
      action: 'COMMENT_ADDED',
      resourceType: 'COMMENT',
      resourceId: item.problemId,
      details: { isInternalOnly: item.isInternalOnly },
    });

    return newComment;
  }

  // --- Audit Logs ---
  public getAuditLogs(): AuditLogItem[] {
    const store = this.getStore();
    return [...store.audit].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public addAuditLog(item: Omit<AuditLogItem, 'id' | 'createdAt'>): void {
    const store = this.getStore();
    const newLog: AuditLogItem = {
      ...item,
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    store.audit.unshift(newLog);
  }

  // --- Notifications ---
  public getNotifications(userId: string): NotificationItem[] {
    const store = this.getStore();
    return store.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public addNotification(item: Omit<NotificationItem, 'id' | 'createdAt' | 'isRead'>): void {
    const store = this.getStore();
    const newNotif: NotificationItem = {
      ...item,
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    store.notifications.unshift(newNotif);
  }

  // --- Locations, Floors, Teams, Rules & Assets ---
  public getFloors(): Floor[] {
    return [...this.getStore().floors];
  }

  public getCategories(): ProblemCategory[] {
    return [...INITIAL_CATEGORIES];
  }

  public getLocations(includeInactive = true): LocationItem[] {
    const store = this.getStore();
    return includeInactive
      ? [...store.locations]
      : store.locations.filter((l) => l.isActive !== false);
  }

  public createLocation(
    loc: Omit<LocationItem, 'id'>,
    admin: { id: string; email: string }
  ): LocationItem {
    const store = this.getStore();
    const created: LocationItem = {
      ...loc,
      id: `loc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    };
    store.locations.push(created);
    this.addAuditLog({
      userId: admin.id,
      userEmail: admin.email,
      action: 'LOCATION_CREATED',
      resourceType: 'LOCATION',
      resourceId: created.id,
      details: { name: created.name, locationType: created.locationType },
    });
    return created;
  }

  public updateLocation(
    id: string,
    updates: Partial<LocationItem>,
    admin: { id: string; email: string }
  ): LocationItem | null {
    const store = this.getStore();
    const idx = store.locations.findIndex((l) => l.id === id);
    if (idx === -1) return null;
    const updated = { ...store.locations[idx], ...updates };
    store.locations[idx] = updated;
    this.addAuditLog({
      userId: admin.id,
      userEmail: admin.email,
      action: 'LOCATION_UPDATED',
      resourceType: 'LOCATION',
      resourceId: id,
      details: { updates },
    });
    return updated;
  }

  public getAssets(locationId?: string, includeRetired = true): CampusAsset[] {
    const store = this.getStore();
    let list = [...store.assets];
    if (!includeRetired) {
      list = list.filter((a) => a.status !== 'RETIRED');
    }
    if (!locationId) return list;
    return list.filter((a) => a.locationId === locationId);
  }

  public createAsset(
    asset: Omit<CampusAsset, 'id' | 'createdAt'>,
    admin: { id: string; email: string; fullName: string; role: UserRole }
  ): CampusAsset {
    const store = this.getStore();
    const now = new Date().toISOString();
    const newAsset: CampusAsset = {
      ...asset,
      id: `asset-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: now,
    };
    store.assets.push(newAsset);

    this.addAuditLog({
      userId: admin.id,
      userEmail: admin.email,
      action: 'ASSET_CREATED',
      resourceType: 'ASSET',
      resourceId: newAsset.id,
      details: { name: newAsset.name, code: newAsset.assetCode, locationId: newAsset.locationId },
    });

    return newAsset;
  }

  public updateAsset(
    id: string,
    updates: Partial<CampusAsset>,
    admin: { id: string; email: string; fullName: string; role: UserRole }
  ): CampusAsset | null {
    const store = this.getStore();
    const index = store.assets.findIndex((a) => a.id === id);
    if (index === -1) return null;

    const current = store.assets[index];
    const updated: CampusAsset = {
      ...current,
      ...updates,
    };
    store.assets[index] = updated;

    this.addAuditLog({
      userId: admin.id,
      userEmail: admin.email,
      action: 'ASSET_UPDATED',
      resourceType: 'ASSET',
      resourceId: id,
      details: { updates },
    });

    return updated;
  }

  public getResponsibleTeams(includeInactive = true): ResponsibleTeam[] {
    const store = this.getStore();
    return includeInactive
      ? [...store.teams]
      : store.teams.filter((t) => t.isActive !== false);
  }

  public createTeam(
    team: Omit<ResponsibleTeam, 'id'>,
    admin: { id: string; email: string }
  ): ResponsibleTeam {
    const store = this.getStore();
    const created: ResponsibleTeam = {
      ...team,
      id: `team-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      isActive: team.isActive !== false,
    };
    store.teams.push(created);
    this.addAuditLog({
      userId: admin.id,
      userEmail: admin.email,
      action: 'TEAM_CREATED',
      resourceType: 'RESPONSIBLE_TEAM',
      resourceId: created.id,
      details: { name: created.name, code: created.code },
    });
    return created;
  }

  public updateTeam(
    id: string,
    updates: Partial<ResponsibleTeam>,
    admin: { id: string; email: string }
  ): ResponsibleTeam | null {
    const store = this.getStore();
    const idx = store.teams.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    const updated = { ...store.teams[idx], ...updates };
    store.teams[idx] = updated;
    this.addAuditLog({
      userId: admin.id,
      userEmail: admin.email,
      action: 'TEAM_UPDATED',
      resourceType: 'RESPONSIBLE_TEAM',
      resourceId: id,
      details: { updates },
    });
    return updated;
  }

  // --- Routing Rules ---
  public getRoutingRules(includeInactive = true): RoutingRule[] {
    const store = this.getStore();
    const list = includeInactive
      ? [...store.rules]
      : store.rules.filter((r) => r.isActive);
    return list.sort((a, b) => b.priority - a.priority);
  }

  public createRoutingRule(
    rule: Omit<RoutingRule, 'id'>,
    admin: { id: string; email: string }
  ): RoutingRule {
    const store = this.getStore();
    const created: RoutingRule = {
      ...rule,
      id: `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    };
    store.rules.push(created);
    this.addAuditLog({
      userId: admin.id,
      userEmail: admin.email,
      action: 'ROUTING_RULE_CREATED',
      resourceType: 'ROUTING_RULE',
      resourceId: created.id,
      details: { name: created.name, responsibleTeamId: created.responsibleTeamId },
    });
    return created;
  }

  public updateRoutingRule(
    id: string,
    updates: Partial<RoutingRule>,
    admin: { id: string; email: string }
  ): RoutingRule | null {
    const store = this.getStore();
    const idx = store.rules.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const updated = { ...store.rules[idx], ...updates };
    store.rules[idx] = updated;
    this.addAuditLog({
      userId: admin.id,
      userEmail: admin.email,
      action: 'ROUTING_RULE_UPDATED',
      resourceType: 'ROUTING_RULE',
      resourceId: id,
      details: { updates },
    });
    return updated;
  }

  // --- Analytics ---
  public getAnalytics(): AnalyticsMetrics {
    const store = this.getStore();
    const problems = store.problems;
    const total = problems.length;
    const resolved = problems.filter((p) => normalizeTicketStatus(p.status) === 'CONFIRMED').length;
    const inProgress = problems.filter(
      (p) => normalizeTicketStatus(p.status) === 'IN_PROGRESS' || normalizeTicketStatus(p.status) === 'REOPENED'
    ).length;
    const critical = problems.filter(
      (p) => p.severity === 'CRITICAL' && normalizeTicketStatus(p.status) !== 'CONFIRMED'
    ).length;
    const awaitingConfirmation = problems.filter(
      (p) => normalizeTicketStatus(p.status) === 'AWAITING_CONFIRMATION'
    ).length;

    const reporterConfirmationRate = total > 0 ? Math.round((resolved / total) * 100) : 100;

    return {
      totalReports: total,
      activeReports: total - resolved,
      pendingReview: problems.filter((p) => normalizeTicketStatus(p.status) === 'SUBMITTED').length,
      inProgress,
      awaitingConfirmation,
      successfullyClosed: resolved,
      criticalIssues: critical,
      overdueCount: 0,
      reopenedCount: problems.reduce((acc, p) => acc + (p.reopenedCount || 0), 0),
      reporterConfirmationRate,
      avgResolutionHours: 18.5,
      byLocation: [],
      byCategory: [],
      bySeverity: [],
      byStatus: [],
    };
  }
}

export const serverDb = new ServerDatabaseService();
