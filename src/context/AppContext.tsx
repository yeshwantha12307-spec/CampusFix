import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import {
  AuditLogEntry,
  CampusIncident,
  CampusLocationConfig,
  Category,
  Complaint,
  ComplaintCollaborator,
  ComplaintImage,
  Department,
  DepartmentHandoff,
  EvidencePhoto,
  NotificationItem,
  Priority,
  ReassignmentRequest,
  RoutingRule,
  SLARule,
  Status,
  StudentFeedback,
  Tenant,
  User,
  UserRole,
  ITStaffName,
  ITStaffRole,
} from '../types';
import {
  CAMPUS_HOTSPOTS,
  DEFAULT_TENANT_ID,
  DEMO_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_COMPLAINTS,
  INITIAL_INCIDENTS,
  INITIAL_MAM_LOCATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_REASSIGNMENT_REQUESTS,
  INITIAL_ROUTING_RULES,
  INITIAL_SLA_RULES,
  SYSTEM_TENANTS,
} from '../data/mockData';
import {
  isCrossDepartmentIssue,
  resolveReporterDepartment,
} from '../services/routing/departmentResolver';
import { matchITStaffResponsibility, IT_STAFF_RECORDS } from '../data/mamcetItDepartment';
import { useAuth } from './AuthContext';
import { canAccessView, hasPermission } from '../lib/permissions';
import { DbUser } from '../types/database';
import { fetchReferenceData, SupabaseReferenceBundle } from '../services/supabase/referenceService';
import {
  addSupabaseComment,
  assignSupabaseProblem,
  createSupabaseComplaint,
  fetchAllAuthorizedComplaints,
  mapDbSeverityToUiPriority,
  transitionSupabaseProblemStatus,
  verifySupabaseProblemResolution,
} from '../services/supabase/complaintService';
import {
  fetchUserNotifications,
  markAllSupabaseNotificationsRead,
  markSupabaseNotificationRead,
} from '../services/supabase/notificationService';
import { fetchAuditLogs } from '../services/supabase/auditService';
import {
  createLocationRecord,
  createRoutingRuleRecord,
  deactivateLocationRecord,
  deleteRoutingRuleRecord,
  fetchCollegeUsers,
  toggleRoutingRuleRecord,
  updateCollegeUserAccount,
  updateRoutingRuleRecord,
} from '../services/supabase/adminService';

const EMPTY_SUPABASE_TENANT: Tenant = {
  id: '',
  name: 'Institutional Workspace',
  shortName: 'CampusFix',
  code: 'CAMPUS',
  status: 'active',
  environment: 'Production',
  isDemoWorkspace: false,
  domain: 'mamcet.com',
  city: '',
  state: '',
  adminName: 'College Administrator',
  adminEmail: '',
  phone: '',
  description: 'Verified Supabase College Workspace',
  buildingsCount: 0,
  departmentsCount: 0,
  activeUsersCount: 0,
  createdAt: '',
};

function mapDbCollegesToTenants(refs: SupabaseReferenceBundle): Tenant[] {
  return refs.colleges.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.short_code || c.name.slice(0, 8),
    code: c.short_code || 'MAM',
    status: 'active',
    environment: 'Production',
    isDemoWorkspace: false,
    domain: 'mamcet.com',
    city: '',
    state: '',
    adminName: 'College Administrator',
    adminEmail: '',
    phone: '',
    logoUrl: c.logo_url || undefined,
    description: c.tagline || `${c.name} CampusFix Workspace`,
    buildingsCount: refs.buildings.filter((b) => b.college_id === c.id).length,
    departmentsCount: refs.departments.filter((d) => d.college_id === c.id).length,
    activeUsersCount: 0,
    createdAt: c.created_at || new Date().toISOString(),
  }));
}

function mapDbLocationsToUiLocations(refs: SupabaseReferenceBundle): CampusLocationConfig[] {
  const validTypes: CampusLocationConfig['type'][] = [
    'Classroom',
    'Lab',
    'Office',
    'Hostel',
    'Common Area',
    'Washroom',
    'Cafeteria',
  ];

  return refs.locations.map((loc) => {
    const floor = refs.floors.find((f) => f.id === loc.floor_id);
    const building = refs.buildings.find((b) => b.id === floor?.building_id);
    const college = refs.colleges.find((c) => c.id === building?.college_id);
    const matchedType: CampusLocationConfig['type'] =
      validTypes.find((t) => t.toLowerCase() === loc.location_type.toLowerCase()) || 'Common Area';

    return {
      id: loc.id,
      tenantId: building?.college_id || refs.colleges[0]?.id || '',
      building: building?.name || 'Campus Block',
      floor: floor?.name || (floor ? `Floor ${floor.floor_number}` : 'Ground Floor'),
      room: loc.room_number ? `${loc.name} (${loc.room_number})` : loc.name,
      type: matchedType,
      qrCode: `CF:${college?.short_code || 'MAM'}:${building?.code || 'BLD'}:${loc.id.slice(0, 8).toUpperCase()}`,
      description: loc.location_type,
    };
  });
}

function mapDbRoutingRulesToUi(refs: SupabaseReferenceBundle): RoutingRule[] {
  return refs.routingRules.map((r) => {
    const category = refs.categories.find((c) => c.id === r.category_id);
    const team = refs.responsibleTeams.find((t) => t.id === r.responsible_team_id);
    const priority = r.severity ? mapDbSeverityToUiPriority(r.severity) : 'Medium';
    const slaHours = priority === 'Critical' ? 2 : priority === 'High' ? 8 : priority === 'Low' ? 48 : 24;
    return {
      id: r.id,
      tenant_id: r.college_id,
      tenantId: r.college_id,
      category: (category?.name as Category) || 'Infrastructure',
      subCategory: r.name,
      issue_category_id: r.category_id || undefined,
      responsible_department_id: 'IT',
      responsible_team_id: r.responsible_team_id,
      responsibleDepartment: team?.name || 'Campus Support',
      responsibleTeam: team?.name || 'Campus Maintenance Team',
      priority,
      sla_hours: slaHours,
      slaHours,
      is_active: r.is_active !== false,
      isActive: r.is_active !== false,
      description: r.name,
      locationOverride: r.location_type
        ? {
            buildingKeyword: r.location_type,
            department: team?.name || 'Campus Support',
            team: team?.name || 'Campus Maintenance Team',
          }
        : undefined,
    };
  });
}

interface AppContextType {
  // Multi-Tenant Platform State
  tenants: Tenant[];
  currentTenant: Tenant;
  switchTenant: (tenantId: string) => void;
  registerNewTenant: (data: {
    name: string;
    domain: string;
    adminName: string;
    adminEmail: string;
    phone?: string;
    city: string;
    state: string;
  }) => Tenant;
  updateTenantStatus: (tenantId: string, status: 'active' | 'suspended') => void;

  // Locations Configuration (Admin -> Locations)
  campusLocations: CampusLocationConfig[];
  addCampusLocation: (data: {
    building: string;
    floor: string;
    room: string;
    type: CampusLocationConfig['type'];
    description?: string;
    floorId?: string;
    departmentId?: string | null;
  }) => Promise<CampusLocationConfig>;
  deleteCampusLocation: (locationId: string) => Promise<void>;

  // Live Supabase Reference & Operational State
  supabaseRefs: SupabaseReferenceBundle | null;
  collegeUsers: DbUser[];
  isDataLoading: boolean;
  dataError: string | null;
  refreshData: () => Promise<void>;
  updateUserRole: (
    targetUserId: string,
    role: string,
    departmentId?: string | null,
    responsibleTeamId?: string | null
  ) => Promise<void>;

  // Active User & Role
  currentUser: User | null;
  activeRole: UserRole;
  switchRole: (role: UserRole) => void;
  switchStaffUser: (userKey: string) => void;
  loginAs: (role: UserRole, customUser?: Partial<User>) => void;
  logout: () => void;

  // Scoped Data (Filtered strictly by currentTenant.id)
  complaints: Complaint[];
  allComplaints: Complaint[]; // For Super Admin
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
  incidents: CampusIncident[];
  slaRules: Record<Priority, SLARule>;
  unreadNotificationCount: number;
  isRealtimeConnected: boolean;
  lastSyncTimestamp: string;

  // Intelligent Cross-Department Routing Rules
  routingRules: RoutingRule[];
  addRoutingRule: (
    data: Omit<RoutingRule, 'id'> & {
      categoryId?: string | null;
      responsibleTeamId?: string;
      severity?: string | null;
    }
  ) => Promise<RoutingRule>;
  updateRoutingRule: (
    id: string,
    updates: Partial<RoutingRule> & {
      categoryId?: string | null;
      responsibleTeamId?: string;
      severity?: string | null;
    }
  ) => Promise<void>;
  toggleRoutingRule: (id: string) => Promise<void>;
  deleteRoutingRule: (id: string) => Promise<void>;

  // Manual Reassignments & Approvals
  reassignmentRequests: ReassignmentRequest[];
  requestReassignment: (
    complaintId: string,
    toDepartment: string,
    toTeam: string,
    reason: string,
    options?: { toTeamId?: string; toStaffId?: string; toStaffName?: string }
  ) => Promise<void>;
  approveReassignment: (
    requestId: string,
    notes?: string,
    overrideAssignee?: { staffId?: string; teamId?: string }
  ) => Promise<void>;
  rejectReassignment: (requestId: string, notes?: string) => Promise<void>;
  directReassign: (
    complaintId: string,
    toDepartment: string,
    toTeam: string,
    reason: string,
    options?: { toTeamId?: string; toStaffId?: string }
  ) => Promise<void>;

  // Multi-Department Collaboration
  addComplaintCollaborator: (
    complaintId: string,
    department: string,
    team: string,
    role?: 'Primary' | 'Secondary' | 'Support'
  ) => void;
  removeComplaintCollaborator: (complaintId: string, departmentId: string) => void;

  // Sound Chime Control
  isAudioMuted: boolean;
  toggleAudioMute: () => void;
  playAudioChime: (type: 'submit' | 'alert' | 'success') => void;

  // Complaint Lifecycle
  submitComplaint: (data: {
    title: string;
    description: string;
    location: { campus?: string; building: string; floor: string; room: string; qrCodeScanned?: string };
    locationId?: string;
    categoryId?: string;
    problemTypeId?: string | null;
    assetId?: string | null;
    responsibleTeamId?: string | null;
    category: Category;
    subCategory?: string;
    department?: Department;
    reportedDepartment?: string;
    responsibleDepartment?: string;
    responsibleTeam?: string;
    responsibleStaffName?: string;
    responsibleStaffRole?: string;
    reporterYear?: string;
    issueCategory?: string;
    priority: Priority;
    severity: number;
    confidence: number;
    aiSummary: string;
    aiRecommendation: string;
    sentiment: Complaint['sentiment'];
    imageUrl?: string;
    images?: ComplaintImage[];
    aiReasoningSummary?: string;
    collaboratingDepartments?: { department: string; team?: string; role: string }[];
  }) => Promise<Complaint>;

  acceptWork: (complaintId: string) => Promise<void>;
  startWork: (complaintId: string, beforePhotoUrl?: string, note?: string) => Promise<void>;
  completeWork: (complaintId: string, afterPhotoUrl: string, summaryNote?: string) => Promise<void>;
  verifyStudentResolution: (
    complaintId: string,
    isFixed: boolean,
    feedback?: StudentFeedback,
    reopenData?: { reason: string; photoUrl?: string }
  ) => Promise<void>;
  confirmStudentResolution: (complaintId: string) => Promise<void>;

  updateComplaintStatus: (
    complaintId: string,
    newStatus: Status,
    note?: string,
    evidencePhoto?: string
  ) => Promise<void>;
  assignComplaint: (
    complaintId: string,
    department: Department,
    staffName?: string,
    staffId?: string,
    team?: string,
    teamId?: string | null
  ) => Promise<void>;
  overridePriority: (complaintId: string, newPriority: Priority, reason: string) => Promise<void>;
  addStaffNote: (complaintId: string, noteText: string, isInternal?: boolean) => Promise<void>;
  mergeToExistingComplaint: (existingTicketId: string, studentId: string, studentName: string) => void;

  // Incidents & SLA
  declareIncident: (data: {
    title: string;
    block: string;
    category: Category;
    severity: 'Critical' | 'High' | 'Medium';
    relatedTicketIds: string[];
    noticeMessage: string;
  }) => CampusIncident;
  updateSlaRule: (priority: Priority, maxHours: number, warnHours: number) => void;

  // Notifications
  markNotificationAsRead: (notificationId: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;

  // Utils
  resetDemoData: () => void;
  getComplaintById: (id: string) => Complaint | undefined;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEYS = {
  TENANTS: 'cf_realtime_tenants_v2',
  CURRENT_TENANT: 'cf_realtime_current_tenant_v2',
  COMPLAINTS: 'cf_realtime_complaints_v2',
  LOCATIONS: 'cf_realtime_locations_v2',
  NOTIFICATIONS: 'cf_realtime_notifications_v2',
  ACTIVE_ROLE: 'cf_realtime_role_v2',
  AUDIT_LOGS: 'cf_realtime_audits_v2',
  INCIDENTS: 'cf_realtime_incidents_v2',
  SLA_RULES: 'cf_realtime_sla_rules_v2',
  AUDIO_MUTED: 'cf_realtime_audio_muted_v2',
  ROUTING_RULES: 'cf_realtime_routing_rules_v2',
  REASSIGNMENTS: 'cf_realtime_reassignments_v2',
};

// Purge any legacy sample mock data from previous sessions
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    const legacyKeys = [
      'campusfix_complaints_v4',
      'campusfix_notifications_v4',
      'campusfix_audit_logs_v4',
      'campusfix_incidents_v4',
      'campusfix_routing_rules_v5',
      'campusfix_reassignments_v5',
      'campusfix_complaints_v3',
      'campusfix_notifications_v3',
      'cf_realtime_db_complaints_v1',
      'cf_realtime_db_notifications_v1',
      'cf_realtime_db_audits_v1',
      'cf_realtime_db_incidents_v1',
      'cf_realtime_db_reassignments_v1',
    ];
    legacyKeys.forEach((key) => localStorage.removeItem(key));
  }
} catch {
  // Ignore in SSR/restricted environments
}

// Web Audio API Synth Chime for instantaneous real-time alerts
function playSystemChime(type: 'submit' | 'alert' | 'success') {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'submit') {
      // Pleasant rising chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } else if (type === 'alert') {
      // High alert chime
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } else {
      // Success fanfare chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
      osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.22); // C6
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    }
  } catch {
    // Ignore audio permission/context errors
  }
}

// BroadcastChannel for cross-tab instantaneous real-time sync
const broadcastChannel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel('campusfix_multitenant_realtime')
    : null;

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const auth = useAuth();

  // 1. Tenants List
  const [tenants, setTenants] = useState<Tenant[]>(() => {
    if (auth.isSupabaseMode) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TENANTS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse tenants', e);
    }
    return SYSTEM_TENANTS;
  });

  // 2. Currently Selected Tenant (Defaults to M.A.M. CET demo; in Supabase mode driven by user's college)
  const [currentTenantId, setCurrentTenantId] = useState<string>(() => {
    if (auth.isSupabaseMode) return auth.collegeId || '';
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_TENANT);
    return saved || DEFAULT_TENANT_ID;
  });

  const currentTenant = useMemo(() => {
    if (auth.isSupabaseMode) {
      return (
        tenants.find((t) => t.id === currentTenantId) ||
        tenants.find((t) => t.id === auth.collegeId) ||
        tenants[0] ||
        EMPTY_SUPABASE_TENANT
      );
    }
    return tenants.find((t) => t.id === currentTenantId) || tenants[0] || SYSTEM_TENANTS[0];
  }, [auth.isSupabaseMode, auth.collegeId, tenants, currentTenantId]);

  // 3. Audio Chime Mute Setting
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.AUDIO_MUTED) === 'true';
  });

  const toggleAudioMute = () => {
    setIsAudioMuted((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEYS.AUDIO_MUTED, String(next));
      return next;
    });
  };

  const playAudioChime = useCallback(
    (type: 'submit' | 'alert' | 'success') => {
      if (!isAudioMuted) {
        playSystemChime(type);
      }
    },
    [isAudioMuted]
  );

  // 4. Role and Current User
  // In Supabase authenticated mode, identity and role come strictly from verified database profile.
  const [activeRole, setActiveRole] = useState<UserRole>(() => {
    if (auth.isSupabaseMode) return auth.uiRole;
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_ROLE);
    return (saved as UserRole) || 'student';
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    if (auth.isSupabaseMode) return auth.profile;
    const baseUser = DEMO_USERS[activeRole] || DEMO_USERS.student;
    return {
      ...baseUser,
      tenantId: currentTenantId,
    };
  });

  useEffect(() => {
    if (!auth.isSupabaseMode) return;
    if (auth.isAuthenticated && auth.profile) {
      setActiveRole(auth.uiRole);
      setCurrentUser(auth.profile);
    } else {
      setCurrentUser(null);
      setActiveRole('student');
    }
  }, [auth.isSupabaseMode, auth.isAuthenticated, auth.profile, auth.uiRole]);

  // 5. Configurable Campus Locations (Admin -> Locations)
  const [campusLocations, setCampusLocations] = useState<CampusLocationConfig[]>(() => {
    if (auth.isSupabaseMode) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LOCATIONS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse locations', e);
    }
    return INITIAL_MAM_LOCATIONS;
  });

  // 6. Master Complaints Dataset
  const [allComplaints, setAllComplaints] = useState<Complaint[]>(() => {
    if (auth.isSupabaseMode) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.COMPLAINTS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse complaints', e);
    }
    return INITIAL_COMPLAINTS;
  });

  // 7. Master Notifications
  const [allNotifications, setAllNotifications] = useState<NotificationItem[]>(() => {
    if (auth.isSupabaseMode) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse notifications', e);
    }
    return INITIAL_NOTIFICATIONS;
  });

  // 8. Master Audit Logs
  const [allAuditLogs, setAllAuditLogs] = useState<AuditLogEntry[]>(() => {
    if (auth.isSupabaseMode) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse audit logs', e);
    }
    return INITIAL_AUDIT_LOGS;
  });

  // 9. Master Incidents
  const [allIncidents, setAllIncidents] = useState<CampusIncident[]>(() => {
    if (auth.isSupabaseMode) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.INCIDENTS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse incidents', e);
    }
    return INITIAL_INCIDENTS;
  });

  // 10. SLA Rules
  const [slaRules, setSlaRules] = useState<Record<Priority, SLARule>>(() => {
    if (auth.isSupabaseMode) return INITIAL_SLA_RULES;
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SLA_RULES);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse SLA rules', e);
    }
    return INITIAL_SLA_RULES;
  });

  // 11. Intelligent Cross-Department Routing Rules
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>(() => {
    if (auth.isSupabaseMode) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ROUTING_RULES);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse routing rules', e);
    }
    return INITIAL_ROUTING_RULES;
  });

  // 12. Manual Reassignment Requests
  const [reassignmentRequests, setReassignmentRequests] = useState<ReassignmentRequest[]>(() => {
    if (auth.isSupabaseMode) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.REASSIGNMENTS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse reassignment requests', e);
    }
    return INITIAL_REASSIGNMENT_REQUESTS;
  });

  const [supabaseRefs, setSupabaseRefs] = useState<SupabaseReferenceBundle | null>(null);
  const [collegeUsers, setCollegeUsers] = useState<DbUser[]>([]);
  const [isDataLoading, setIsDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState<boolean>(!auth.isSupabaseMode);
  const [lastSyncTimestamp, setLastSyncTimestamp] = useState<string>(new Date().toISOString());

  // Live Supabase data hydration (never silently falls back to demo/mock data)
  const refreshData = useCallback(async () => {
    if (!auth.isSupabaseMode) return;

    if (!auth.isAuthenticated || !auth.profile) {
      setSupabaseRefs(null);
      setCollegeUsers([]);
      setAllComplaints([]);
      setAllNotifications([]);
      setAllAuditLogs([]);
      setCampusLocations([]);
      setRoutingRules([]);
      setTenants([]);
      setDataError(null);
      setIsRealtimeConnected(false);
      return;
    }

    setIsDataLoading(true);
    setDataError(null);

    try {
      const refs = await fetchReferenceData();
      setSupabaseRefs(refs);

      const dbTenants = mapDbCollegesToTenants(refs);
      setTenants(dbTenants);

      const resolvedTenantId =
        (auth.collegeId && dbTenants.some((t) => t.id === auth.collegeId) && auth.collegeId) ||
        dbTenants[0]?.id ||
        '';
      if (resolvedTenantId) {
        setCurrentTenantId((prev) =>
          prev && dbTenants.some((t) => t.id === prev) ? prev : resolvedTenantId
        );
      }

      setCampusLocations(mapDbLocationsToUiLocations(refs));
      setRoutingRules(mapDbRoutingRulesToUi(refs));

      const canViewAudits =
        hasPermission(auth.canonicalRole, 'view_audit_logs') ||
        canAccessView(auth.canonicalRole, 'admin-dashboard');
      const canManageOrAssignUsers =
        auth.canonicalRole === 'IT_ADMIN' ||
        auth.canonicalRole === 'SUPER_ADMIN' ||
        auth.canonicalRole === 'HOD' ||
        auth.canonicalRole === 'COORDINATOR';

      const [loadedComplaints, loadedNotifications, loadedAudits, loadedUsers] = await Promise.all([
        fetchAllAuthorizedComplaints(refs),
        fetchUserNotifications(auth.profile.id),
        canViewAudits
          ? fetchAuditLogs(auth.collegeId || resolvedTenantId).catch(() => [])
          : Promise.resolve([] as AuditLogEntry[]),
        canManageOrAssignUsers
          ? fetchCollegeUsers().catch(() => [] as DbUser[])
          : Promise.resolve([] as DbUser[]),
      ]);

      setAllComplaints(loadedComplaints);
      setAllNotifications(loadedNotifications);
      setAllAuditLogs(loadedAudits);
      setCollegeUsers(loadedUsers);
      setIsRealtimeConnected(true);
      setLastSyncTimestamp(new Date().toISOString());
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to load authenticated data from Supabase.';
      setDataError(message);
      setIsRealtimeConnected(false);
    } finally {
      setIsDataLoading(false);
    }
  }, [auth.isSupabaseMode, auth.isAuthenticated, auth.profile, auth.collegeId, auth.canonicalRole]);

  useEffect(() => {
    if (!auth.isSupabaseMode) return;
    void refreshData();
  }, [auth.isSupabaseMode, refreshData]);

  // Strict Tenant-Scoped Data Views
  // College Admins, Students, Faculty, Staff see ONLY their tenant's complaints.
  // Super Admin can view across the platform.
  const complaints = useMemo(() => {
    return allComplaints.filter((c) => c.tenantId === currentTenant.id);
  }, [allComplaints, currentTenant.id]);

  const notifications = useMemo(() => {
    return allNotifications.filter((n) => !n.tenantId || n.tenantId === currentTenant.id);
  }, [allNotifications, currentTenant.id]);

  const auditLogs = useMemo(() => {
    return allAuditLogs.filter((a) => !a.tenantId || a.tenantId === currentTenant.id);
  }, [allAuditLogs, currentTenant.id]);

  const incidents = useMemo(() => {
    return allIncidents.filter((i) => !i.tenantId || i.tenantId === currentTenant.id);
  }, [allIncidents, currentTenant.id]);

  const tenantLocations = useMemo(() => {
    return campusLocations.filter((l) => l.tenantId === currentTenant.id);
  }, [campusLocations, currentTenant.id]);

  // Broadcast Helper
  const broadcastSync = useCallback(
    (actionType: string, payload?: any) => {
      setLastSyncTimestamp(new Date().toISOString());
      if (broadcastChannel) {
        broadcastChannel.postMessage({
          type: actionType,
          tenantId: currentTenant.id,
          payload,
          timestamp: Date.now(),
        });
      }
    },
    [currentTenant.id]
  );

  // Cross-Tab Real-time Synchronization Listener (Demo mode only)
  useEffect(() => {
    if (auth.isSupabaseMode || !broadcastChannel) return;

    const handleMessage = (event: MessageEvent) => {
      if (!event.data || !event.data.type) return;

      setLastSyncTimestamp(new Date().toISOString());

      // If message is for this tenant or platform, play alert chime and refresh state
      if (!event.data.tenantId || event.data.tenantId === currentTenant.id) {
        playAudioChime('alert');
      }

      // Reload state from localStorage
      try {
        const savedComplaints = localStorage.getItem(STORAGE_KEYS.COMPLAINTS);
        if (savedComplaints) setAllComplaints(JSON.parse(savedComplaints));

        const savedNotifs = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
        if (savedNotifs) setAllNotifications(JSON.parse(savedNotifs));

        const savedAudits = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
        if (savedAudits) setAllAuditLogs(JSON.parse(savedAudits));

        const savedIncidents = localStorage.getItem(STORAGE_KEYS.INCIDENTS);
        if (savedIncidents) setAllIncidents(JSON.parse(savedIncidents));

        const savedTenants = localStorage.getItem(STORAGE_KEYS.TENANTS);
        if (savedTenants) setTenants(JSON.parse(savedTenants));

        const savedLocations = localStorage.getItem(STORAGE_KEYS.LOCATIONS);
        if (savedLocations) setCampusLocations(JSON.parse(savedLocations));
      } catch (err) {
        console.error('Failed to reload state from broadcast event:', err);
      }
    };

    broadcastChannel.addEventListener('message', handleMessage);

    // Fallback: window storage event
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.COMPLAINTS && e.newValue) {
        setAllComplaints(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.NOTIFICATIONS && e.newValue) {
        setAllNotifications(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.AUDIT_LOGS && e.newValue) {
        setAllAuditLogs(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.INCIDENTS && e.newValue) {
        setAllIncidents(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.LOCATIONS && e.newValue) {
        setCampusLocations(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.TENANTS && e.newValue) {
        setTenants(JSON.parse(e.newValue));
      }
    };

    window.addEventListener('storage', handleStorageEvent);

    return () => {
      broadcastChannel.removeEventListener('message', handleMessage);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [auth.isSupabaseMode, currentTenant.id, playAudioChime]);

  // Persistence to localStorage (Demo mode only; never persist or cache mock DB data in Supabase mode)
  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.TENANTS, JSON.stringify(tenants));
  }, [auth.isSupabaseMode, tenants]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.CURRENT_TENANT, currentTenantId);
  }, [auth.isSupabaseMode, currentTenantId]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(allComplaints));
  }, [auth.isSupabaseMode, allComplaints]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.LOCATIONS, JSON.stringify(campusLocations));
  }, [auth.isSupabaseMode, campusLocations]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(allNotifications));
  }, [auth.isSupabaseMode, allNotifications]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(allAuditLogs));
  }, [auth.isSupabaseMode, allAuditLogs]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.INCIDENTS, JSON.stringify(allIncidents));
  }, [auth.isSupabaseMode, allIncidents]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.SLA_RULES, JSON.stringify(slaRules));
  }, [auth.isSupabaseMode, slaRules]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.ROUTING_RULES, JSON.stringify(routingRules));
  }, [auth.isSupabaseMode, routingRules]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.REASSIGNMENTS, JSON.stringify(reassignmentRequests));
  }, [auth.isSupabaseMode, reassignmentRequests]);

  useEffect(() => {
    if (auth.isSupabaseMode) return;
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, activeRole);
  }, [auth.isSupabaseMode, activeRole]);

  // Section 9: Real-Time SLA Escalation Monitor (Demo mode only)
  useEffect(() => {
    if (auth.isSupabaseMode) return;
    const checkSlaEscalations = () => {
      const nowMs = Date.now();
      const escalatedNotifs: NotificationItem[] = [];

      setAllComplaints((prev) => {
        let changed = false;
        const updated: Complaint[] = prev.map((c) => {
          // Only check unresolved complaints
          if (c.status === 'Resolved' || c.status === 'Work Completed') {
            return c;
          }

          let ticketChanged = false;
          const currentDeadline = c.sla?.deadline || new Date(nowMs + 86400000).toISOString();
          const newSla = {
            deadline: currentDeadline,
            totalHours: c.sla?.totalHours || 24,
            isBreached: c.sla?.isBreached || false,
            escalatedLevel: c.sla?.escalatedLevel || ('none' as const),
            breachedAt: c.sla?.breachedAt,
          };
          let isEscalatedToHod = c.isEscalatedToHod;
          let escalationReason = c.escalationReason;
          const newTimeline = [...c.timeline];

          const createdTimeMs = new Date(c.createdAt || c.created_at || nowMs).getTime();
          const deadlineMs = new Date(currentDeadline).getTime();
          const ageMinutes = (nowMs - createdTimeMs) / (60 * 1000);

          // 1. High-priority unacknowledged beyond SLA (15 mins) -> Escalate to IT HOD Mathumitha Mam
          const isHighPriority = c.priority === 'High' || c.priority === 'Critical';
          const isUnacknowledged = (c.status === 'Assigned' || c.status === 'Submitted') && !c.acceptedAt && !c.accepted_at;

          if (isHighPriority && isUnacknowledged && ageMinutes >= 15 && !isEscalatedToHod) {
            isEscalatedToHod = true;
            escalationReason = `High-priority issue unacknowledged after ${Math.round(ageMinutes)}m: Auto-escalated to IT HOD Mathumitha Mam`;
            ticketChanged = true;
            changed = true;

            newTimeline.push({
              id: `t-esc-${Date.now()}`,
              status: 'Escalated',
              title: 'Escalated to IT HOD Mathumitha Mam',
              description: `High-priority ticket remained unacknowledged within SLA. Auto-escalated for immediate HOD intervention.`,
              timestamp: new Date().toISOString(),
              actorName: 'SLA Escalation Engine',
              actorRole: 'System',
            });

            escalatedNotifs.push({
              id: `notif-esc-hod-${c.id}-${Date.now()}`,
              tenantId: c.tenantId,
              userId: 'staff-it-mathumitha',
              targetRole: 'coordinator',
              complaintId: c.id,
              ticketId: c.id,
              title: `[HIGH SLA ALERT] Escalated to HOD: ${c.id}`,
              message: `High-priority issue "${c.title}" at ${c.location.building} has not been acknowledged within SLA. Immediate HOD oversight required.`,
              type: 'urgent_alert',
              read: false,
              createdAt: new Date().toISOString(),
            });
          }

          // 2. Unresolved beyond configured SLA resolution deadline -> Alert staff + HOD
          if (deadlineMs > 0 && nowMs > deadlineMs && !newSla.isBreached) {
            newSla.isBreached = true;
            newSla.escalatedLevel = 'coordinator';
            ticketChanged = true;
            changed = true;

            newTimeline.push({
              id: `t-breach-${Date.now()}`,
              status: 'Escalated',
              title: 'Resolution SLA Breached',
              description: `Resolution time exceeded deadline (${new Date(currentDeadline).toLocaleTimeString()}). Escalation alert dispatched to responsible staff (${c.responsibleStaffName}) and IT HOD Mathumitha Mam.`,
              timestamp: new Date().toISOString(),
              actorName: 'SLA Engine',
              actorRole: 'System',
            });

            escalatedNotifs.push({
              id: `notif-breach-staff-${c.id}-${Date.now()}`,
              tenantId: c.tenantId,
              userId: c.assignedTo?.staffId || 'staff',
              targetRole: 'staff',
              complaintId: c.id,
              ticketId: c.id,
              title: `[SLA OVERDUE] Ticket ${c.id} Resolution Overdue`,
              message: `Issue "${c.title}" has breached configured SLA. Please update status immediately.`,
              type: 'urgent_alert',
              read: false,
              createdAt: new Date().toISOString(),
            });

            escalatedNotifs.push({
              id: `notif-breach-hod-${c.id}-${Date.now()}`,
              tenantId: c.tenantId,
              userId: 'staff-it-mathumitha',
              targetRole: 'coordinator',
              complaintId: c.id,
              ticketId: c.id,
              title: `[HOD SLA BREACH] Overdue Ticket: ${c.id}`,
              message: `Ticket "${c.title}" assigned to ${c.responsibleStaffName} has breached resolution SLA.`,
              type: 'urgent_alert',
              read: false,
              createdAt: new Date().toISOString(),
            });
          }

          if (ticketChanged) {
            return {
              ...c,
              sla: newSla,
              isEscalatedToHod,
              escalationReason,
              timeline: newTimeline,
              updatedAt: new Date().toISOString(),
            };
          }

          return c;
        });

        return changed ? updated : prev;
      });

      if (escalatedNotifs.length > 0) {
        setAllNotifications((prev) => [...escalatedNotifs, ...prev]);
        playAudioChime('alert');
      }
    };

    checkSlaEscalations();
    const interval = setInterval(checkSlaEscalations, 30000);
    return () => clearInterval(interval);
  }, [auth.isSupabaseMode, playAudioChime]);

  // Tenant Switching
  const switchTenant = (tenantId: string) => {
    if (auth.isSupabaseMode && auth.canonicalRole !== 'SUPER_ADMIN') {
      console.warn('Tenant switching is restricted to Super Admin in Supabase mode.');
      return;
    }
    const target = tenants.find((t) => t.id === tenantId);
    if (!target) return;

    setCurrentTenantId(tenantId);
    if (!auth.isSupabaseMode) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_TENANT, tenantId);
      setCurrentUser((prev) => (prev ? { ...prev, tenantId } : null));
      broadcastSync('TENANT_SWITCHED', { tenantId });
    }
  };

  // Register New Tenant (College Onboarding)
  const registerNewTenant = (data: {
    name: string;
    domain: string;
    adminName: string;
    adminEmail: string;
    phone?: string;
    city: string;
    state: string;
  }): Tenant => {
    // Generate code and tenant id
    const cleanName = data.name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const code = cleanName.substring(0, 4) || 'COLG';
    const tenantId = `${cleanName.substring(0, 6).toLowerCase()}-${Date.now().toString(36)}`;

    const newTenant: Tenant = {
      id: tenantId,
      name: data.name,
      shortName: data.name.split(' ').map((w) => w[0]).join('').substring(0, 6).toUpperCase() || code,
      code,
      status: 'active',
      environment: 'Production',
      isDemoWorkspace: false,
      domain: data.domain,
      city: data.city,
      state: data.state,
      adminName: data.adminName,
      adminEmail: data.adminEmail,
      phone: data.phone || '+91 99999 00000',
      description: `${data.name}, located in ${data.city}, ${data.state}.`,
      buildingsCount: 3,
      departmentsCount: 5,
      activeUsersCount: 120,
      createdAt: new Date().toISOString(),
    };

    setTenants((prev) => [...prev, newTenant]);

    // Seed default building & location for new tenant
    const seedLocation: CampusLocationConfig = {
      id: `loc-${Date.now()}`,
      tenantId,
      building: 'Main Academic Block',
      floor: '1st Floor',
      room: 'Room 101',
      type: 'Classroom',
      qrCode: `CF:${code}:MAIN-BLOCK:FL-1:RM-101`,
      description: 'Default classroom location for new tenant workspace',
    };

    setCampusLocations((prev) => [...prev, seedLocation]);

    // Automatically switch to the newly registered college workspace!
    switchTenant(tenantId);

    playAudioChime('success');
    broadcastSync('TENANT_CREATED', { tenantId });

    return newTenant;
  };

  const updateTenantStatus = (tenantId: string, status: 'active' | 'suspended') => {
    setTenants((prev) =>
      prev.map((t) => (t.id === tenantId ? { ...t, status } : t))
    );
    broadcastSync('TENANT_STATUS_UPDATED', { tenantId, status });
  };

  // Locations Management (Admin -> Locations)
  const addCampusLocation = async (data: {
    building: string;
    floor: string;
    room: string;
    type: CampusLocationConfig['type'];
    description?: string;
    floorId?: string;
    departmentId?: string | null;
  }): Promise<CampusLocationConfig> => {
    if (auth.isSupabaseMode) {
      let resolvedFloorId = data.floorId;
      if (!resolvedFloorId && supabaseRefs) {
        const matchedBuilding = supabaseRefs.buildings.find(
          (b) =>
            b.name.toLowerCase() === data.building.trim().toLowerCase() &&
            (!currentTenant.id || b.college_id === currentTenant.id)
        );
        const matchedFloor =
          supabaseRefs.floors.find(
            (f) =>
              (!matchedBuilding || f.building_id === matchedBuilding.id) &&
              ((f.name || '').toLowerCase() === data.floor.trim().toLowerCase() ||
                String(f.floor_number) === data.floor.replace(/\D/g, ''))
          ) ||
          supabaseRefs.floors.find(
            (f) => !matchedBuilding || f.building_id === matchedBuilding.id
          );
        resolvedFloorId = matchedFloor?.id;
      }

      if (!resolvedFloorId) {
        throw new Error(
          'No matching floor exists in Supabase for the selected building. Please pick a valid floor from the dropdown.'
        );
      }

      const created = await createLocationRecord({
        floorId: resolvedFloorId,
        departmentId: data.departmentId ?? null,
        name: data.room.trim(),
        locationType: data.type.toUpperCase(),
        roomNumber: data.room.trim(),
      });

      await refreshData();
      playAudioChime('success');

      return {
        id: created.id,
        tenantId: currentTenant.id,
        building: data.building,
        floor: data.floor,
        room: created.name,
        type: data.type,
        qrCode: `CF:${currentTenant.code || 'MAM'}:${created.id.slice(0, 8).toUpperCase()}`,
        description: data.description,
      };
    }

    const cleanBld = data.building.replace(/[^a-zA-Z0-9]/g, '-').toUpperCase();
    const cleanFlr = data.floor.replace(/[^a-zA-Z0-9]/g, '-').toUpperCase();
    const cleanRm = data.room.replace(/[^a-zA-Z0-9]/g, '-').toUpperCase();
    const qrCode = `CF:${currentTenant.code}:${cleanBld}:${cleanFlr}:${cleanRm}`;

    const newLoc: CampusLocationConfig = {
      id: `loc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      tenantId: currentTenant.id,
      building: data.building,
      floor: data.floor,
      room: data.room,
      type: data.type,
      qrCode,
      description: data.description,
    };

    setCampusLocations((prev) => [...prev, newLoc]);
    playAudioChime('success');
    broadcastSync('LOCATION_ADDED', { locationId: newLoc.id });

    return newLoc;
  };

  const deleteCampusLocation = async (locationId: string): Promise<void> => {
    if (auth.isSupabaseMode) {
      await deactivateLocationRecord(locationId);
      await refreshData();
      return;
    }
    setCampusLocations((prev) => prev.filter((l) => l.id !== locationId));
    broadcastSync('LOCATION_DELETED', { locationId });
  };

  const updateUserRole = async (
    targetUserId: string,
    role: string,
    departmentId?: string | null,
    responsibleTeamId?: string | null
  ): Promise<void> => {
    if (!auth.isSupabaseMode) {
      throw new Error('Role administration via RPC is only available in Supabase mode.');
    }
    await updateCollegeUserAccount({
      targetUserId,
      role,
      departmentId,
      responsibleTeamId,
    });
    await refreshData();
    playAudioChime('success');
  };

  // Auth Functions
  const loginAs = (role: UserRole, customUser?: Partial<User>) => {
    if (auth.isSupabaseMode) {
      console.warn('Demo loginAs is disabled in Supabase authenticated mode.');
      return;
    }
    setActiveRole(role);
    const baseUser = DEMO_USERS[role] || DEMO_USERS.student;
    setCurrentUser({
      ...baseUser,
      tenantId: currentTenant.id,
      ...customUser,
    });
  };

  const logout = () => {
    if (auth.isSupabaseMode) {
      void auth.signOut();
      return;
    }
    setCurrentUser(null);
  };

  const switchStaffUser = (userKey: string) => {
    if (auth.isSupabaseMode) {
      console.warn('Demo staff switching is disabled in Supabase authenticated mode.');
      return;
    }
    const targetUser = (DEMO_USERS as any)[userKey] || DEMO_USERS.analraj;
    setActiveRole(targetUser.role);
    setCurrentUser({
      ...targetUser,
      tenantId: currentTenant.id,
    });
    playAudioChime('alert');
  };

  const switchRole = (role: UserRole) => {
    if (auth.isSupabaseMode) {
      console.warn('Demo role switching is disabled in Supabase authenticated mode.');
      return;
    }
    setActiveRole(role);
    const baseUser = DEMO_USERS[role] || DEMO_USERS.student;
    setCurrentUser({
      ...baseUser,
      tenantId: currentTenant.id,
    });
  };

  // Helper to log audit event
  const logAudit = useCallback(
    (ticketId: string, action: string, previousValue?: string, newValue?: string, reason?: string) => {
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        tenantId: currentTenant.id,
        ticketId,
        timestamp: new Date().toISOString(),
        actorId: currentUser?.id || 'system',
        actorName: currentUser?.name || 'CampusFix System',
        actorRole: currentUser?.role || 'admin',
        action,
        previousValue,
        newValue,
        reason,
      };

      setAllAuditLogs((prev) => [entry, ...prev]);
    },
    [currentUser, currentTenant.id]
  );

  // SLA deadline calculation
  const calculateDeadline = (priority: Priority): string => {
    const hours =
      slaRules[priority]?.maxResolutionHours ||
      (priority === 'Critical' ? 2 : priority === 'High' ? 8 : 24);
    const deadline = new Date(Date.now() + hours * 60 * 60 * 1000);
    return deadline.toISOString();
  };

  // 1. Submit Problem
  const submitComplaint = async (data: {
    title: string;
    description: string;
    location: { campus?: string; building: string; floor: string; room: string; qrCodeScanned?: string };
    locationId?: string;
    categoryId?: string;
    problemTypeId?: string | null;
    assetId?: string | null;
    responsibleTeamId?: string | null;
    category: Category;
    subCategory?: string;
    department?: Department;
    reportedDepartment?: string;
    responsibleDepartment?: string;
    responsibleTeam?: string;
    priority: Priority;
    severity: number;
    confidence: number;
    aiSummary: string;
    aiRecommendation: string;
    sentiment: Complaint['sentiment'];
    imageUrl?: string;
    images?: ComplaintImage[];
    aiReasoningSummary?: string;
    collaboratingDepartments?: { department: string; team?: string; role: string }[];
    responsibleStaffName?: string;
    responsibleStaffRole?: string;
    reporterYear?: string;
    issueCategory?: string;
  }): Promise<Complaint> => {
    if (auth.isSupabaseMode) {
      if (!auth.profile) {
        throw new Error('You must be signed in with a verified profile to submit a complaint.');
      }

      const refs = supabaseRefs;
      const collegeId = auth.collegeId || currentTenant.id || refs?.colleges[0]?.id;
      if (!collegeId) {
        throw new Error('No institutional college workspace is bound to your account.');
      }

      let locationId = data.locationId;
      if (!locationId && refs) {
        const roomLower = data.location.room.trim().toLowerCase();
        const buildingLower = data.location.building.trim().toLowerCase();
        const matchedLoc = refs.locations.find((loc) => {
          const fl = refs.floors.find((f) => f.id === loc.floor_id);
          const bld = refs.buildings.find((b) => b.id === fl?.building_id);
          const nameMatch =
            loc.name.toLowerCase() === roomLower ||
            (loc.room_number && loc.room_number.toLowerCase() === roomLower);
          const bldMatch = !buildingLower || bld?.name.toLowerCase().includes(buildingLower);
          return nameMatch && bldMatch;
        });
        locationId = matchedLoc?.id;
      }

      if (!locationId) {
        throw new Error(
          'Please select a valid campus location registered in the database before submitting.'
        );
      }

      let categoryId = data.categoryId;
      if (!categoryId && refs) {
        const catMatch =
          refs.categories.find((c) =>
            c.name.toLowerCase().includes(data.category.toLowerCase())
          ) || refs.categories[0];
        categoryId = catMatch?.id;
      }

      if (!categoryId) {
        throw new Error('No active problem categories exist in Supabase.');
      }

      const photoSources: string[] = [];
      if (data.images && data.images.length > 0) {
        data.images.forEach((img) => {
          if (img.url) photoSources.push(img.url);
        });
      } else if (data.imageUrl) {
        photoSources.push(data.imageUrl);
      }

      const createdProblem = await createSupabaseComplaint({
        collegeId,
        locationId,
        categoryId,
        problemTypeId: data.problemTypeId ?? null,
        assetId: data.assetId ?? null,
        title: data.title,
        description: data.description,
        severity: data.priority.toUpperCase(),
        aiSuggestedSeverity: data.priority.toUpperCase(),
        aiConfidence: data.confidence,
        aiAnalysisNotes: data.aiReasoningSummary || data.aiSummary,
        responsibleTeamId: data.responsibleTeamId ?? null,
        photoSources,
      });

      await refreshData();
      playAudioChime('submit');

      const nowIso = createdProblem.created_at || new Date().toISOString();
      return {
        id: createdProblem.id,
        ticket_id: createdProblem.ticket_id,
        ticketNumber: createdProblem.ticket_id,
        tenantId: collegeId,
        tenant_id: collegeId,
        title: createdProblem.title,
        description: createdProblem.description,
        location: {
          campus: currentTenant.shortName,
          building: data.location.building,
          floor: data.location.floor,
          room: data.location.room,
        },
        category: data.category,
        department: 'IT',
        reportedDepartment: data.reportedDepartment || 'IT',
        responsibleDepartment: data.responsibleDepartment || 'IT',
        responsibleTeam: data.responsibleTeam || 'IT Infrastructure & Network',
        isCrossDepartment: false,
        priority: data.priority,
        severity: data.severity,
        confidence: data.confidence,
        aiSummary: data.aiSummary,
        aiRecommendation: data.aiRecommendation,
        sentiment: data.sentiment,
        status: 'Submitted',
        createdAt: nowIso,
        updatedAt: createdProblem.updated_at || nowIso,
        sla: {
          deadline: calculateDeadline(data.priority),
          totalHours: slaRules[data.priority]?.maxResolutionHours || 24,
          isBreached: false,
          escalatedLevel: 'none',
        },
        reportedBy: {
          id: auth.profile.id,
          name: auth.profile.name,
          email: auth.profile.email,
          role: auth.profile.role,
          department: auth.profile.department || 'IT',
        },
        timeline: [],
      };
    }

    const currentYear = new Date().getFullYear();
    const tenantCode = currentTenant.code || 'MAM';

    // Calculate sequential number for this tenant (starts at 0 so first complaint is #1)
    let maxCounter = 0;
    const ticketRegex = new RegExp(`CF-${tenantCode}-(?:${currentYear}-)?(\\d+)`);

    for (const c of allComplaints) {
      if (c.tenantId === currentTenant.id) {
        const match = c.id.match(ticketRegex);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxCounter) maxCounter = num;
        }
      }
    }

    const nextCounter = maxCounter + 1;
    const nextTicketId = `CF-${tenantCode}-${currentYear}-${String(nextCounter).padStart(6, '0')}`;
    const now = new Date().toISOString();

    const reporter = currentUser || DEMO_USERS.student;
    const reporterYear = (data.reporterYear || (reporter as any).year || '2nd Year') as any;
    const slaDeadline = calculateDeadline(data.priority);
    const slaHours = slaRules[data.priority]?.maxResolutionHours || 24;

    // College: MAMCET, Department: Information Technology (IT)
    const reportedDepartment = 'IT';

    // Intelligent IT Staff Responsibility Mapping (Section 2 & 5)
    const itMatch = matchITStaffResponsibility({
      title: data.title,
      description: data.description,
      category: data.category,
      reporterYear,
      confidence: data.confidence,
    });

    const responsibleStaffName = (data.responsibleStaffName || itMatch.staffName) as ITStaffName;
    const responsibleStaffRole = (data.responsibleStaffRole || itMatch.staffRole) as ITStaffRole;
    const assignedStaffId = itMatch.staffId;
    const responsibleDepartment = 'IT';
    const responsibleTeam = responsibleStaffRole;

    const isCross = isCrossDepartmentIssue(reportedDepartment, responsibleDepartment);

    const handoffs: DepartmentHandoff[] = [
      {
        id: `ho-${Date.now()}`,
        complaint_id: nextTicketId,
        from_department_id: reportedDepartment,
        to_department_id: responsibleDepartment,
        fromDepartment: reportedDepartment,
        toDepartment: responsibleDepartment,
        toTeam: responsibleTeam,
        reason:
          data.aiReasoningSummary ||
          `Routed to ${responsibleStaffName} (${responsibleStaffRole}): ${itMatch.matchedRule}`,
        changed_by: 'it-routing-engine',
        changedByName: 'CampusFix IT Routing Engine',
        changedByRole: 'System AI',
        created_at: now,
        timestamp: now,
      },
    ];

    const collaborators: ComplaintCollaborator[] = (data.collaboratingDepartments || []).map((collab) => ({
      complaint_id: nextTicketId,
      department_id: collab.department,
      departmentName: collab.department,
      teamName: collab.team,
      role: (collab.role as any) || 'Secondary',
      status: 'Active',
      assignedAt: now,
    }));

    const newComplaint: Complaint = {
      id: nextTicketId,
      ticket_id: nextTicketId,
      ticketNumber: nextTicketId,
      tenantId: currentTenant.id,
      tenant_id: currentTenant.id,
      isLiveDemo: true,
      title: data.title,
      description: data.description,
      location: {
        campus: data.location.campus || `${currentTenant.shortName} Campus`,
        building: data.location.building,
        floor: data.location.floor,
        room: data.location.room,
        qrCodeScanned: data.location.qrCodeScanned,
      },
      category: data.category,
      subCategory: data.subCategory,
      department: 'IT',

      // Cross-Department & Responsibility Core Fields
      reported_department_id: reportedDepartment,
      reportedDepartment,
      reported_department: reportedDepartment,
      responsible_department_id: responsibleDepartment,
      responsibleDepartment,
      responsible_team_id: responsibleTeam,
      responsibleTeam,
      responsibleStaffName,
      responsibleStaffRole,
      responsible_staff: responsibleStaffName,
      responsible_role: responsibleStaffRole,
      assignedTime: now,
      reporterRole: reporter.role || 'student',
      reporterYear,
      issueCategory: data.issueCategory || responsibleStaffRole,
      issueDescription: data.description,
      resolutionDetails: '',
      resolutionProof: '',
      verificationStatus: 'Pending Verification',
      isEscalatedToHod: responsibleStaffName === 'Mathumitha Mam' && itMatch.confidence < 70,
      escalationReason: itMatch.confidence < 70 ? 'Low confidence routing: Escalate to IT HOD for assignment' : undefined,

      isCrossDepartment: isCross,
      aiConfidence: data.confidence,
      aiReasoningSummary: data.aiReasoningSummary || itMatch.matchedRule,
      collaboratingDepartments: collaborators.length > 0 ? collaborators : undefined,
      handoffs,

      priority: data.priority,
      severity: data.severity,
      status: 'Assigned',
      confidence: data.confidence,
      aiSummary: data.aiSummary,
      aiRecommendation: data.aiRecommendation,
      sentiment: data.sentiment,
      imageUrl: data.imageUrl,
      images:
        data.images ||
        (data.imageUrl
          ? [{ id: `img-1`, url: data.imageUrl, capturedAt: now, label: 'Problem Overview', isLiveCapture: true }]
          : []),
      reportedBy: {
        id: reporter.id,
        name: reporter.name,
        email: reporter.email,
        role: reporter.role,
        department: reportedDepartment,
        year: reporterYear,
        registerNumber: reporter.registerNumber,
        phone: reporter.phone,
      },
      assignedTo: {
        department: 'IT',
        team: responsibleTeam,
        staffName: responsibleStaffName,
        staffId: assignedStaffId,
        assignedAt: now,
      },
      sla: {
        deadline: slaDeadline,
        totalHours: slaHours,
        isBreached: false,
        escalatedLevel: 'none',
      },
      affectedStudentsCount: 1,
      subscriberStudentIds: [reporter.id],
      createdAt: now,
      created_at: now,
      updatedAt: now,
      updated_at: now,
      routedAt: now,
      routed_at: now,
      timeline: [
        {
          id: `t-${Date.now()}-1`,
          status: 'Submitted',
          title: 'Complaint Submitted',
          description: `Filed by ${reporter.name} (${reporterYear || 'IT Student'}) with real-time issue context`,
          timestamp: now,
          actorName: reporter.name,
          actorRole: reporter.role || 'student',
        },
        {
          id: `t-${Date.now()}-2`,
          status: 'AI Analyzed',
          title: 'AI Semantic Analysis & Responsibility Detection',
          description: `Auto-classified as ${data.category} (${data.confidence}% confidence). Matched to responsibility: ${responsibleStaffRole}.`,
          timestamp: new Date(Date.now() + 400).toISOString(),
          actorName: 'CampusFix AI Engine',
          actorRole: 'System',
        },
        {
          id: `t-${Date.now()}-3`,
          status: 'Assigned',
          title: `Assigned: ${responsibleStaffName} (${responsibleStaffRole})`,
          description:
            data.aiReasoningSummary ||
            `Responsibility routed to ${responsibleStaffName}. Reason: ${itMatch.matchedRule}. Response SLA: ${slaHours} hours.`,
          timestamp: new Date(Date.now() + 800).toISOString(),
          actorName: 'IT Routing Engine',
          actorRole: 'System',
        },
      ],
    };

    setAllComplaints((prev) => [newComplaint, ...prev]);

    // Audit Log
    logAudit(
      nextTicketId,
      'Complaint Assigned to IT Staff',
      reporter.name,
      `${responsibleStaffName} (${responsibleStaffRole})`,
      data.aiReasoningSummary || itMatch.matchedRule
    );

    // Targeted Section 8 Notifications
    const newNotifications: NotificationItem[] = [
      // 1. Direct Assignment Notification to Assigned Staff (Section 8)
      {
        id: `notif-${Date.now()}-staff-assign`,
        tenantId: currentTenant.id,
        userId: assignedStaffId,
        targetRole: 'staff',
        complaintId: newComplaint.id,
        ticketId: newComplaint.id,
        title: 'New issue assigned to you',
        message: `Issue: ${data.title} | Location: ${data.location.building}, ${data.location.floor} (${data.location.room}) | Priority: ${data.priority} | Reporter: ${reporter.name} (${reporterYear}) | Time reported: Just now | Action: Accept work order.`,
        type: 'assignment',
        read: false,
        createdAt: now,
      },
      // 2. Student Confirmation
      {
        id: `notif-${Date.now()}-std`,
        tenantId: currentTenant.id,
        userId: reporter.id,
        targetRole: reporter.role,
        complaintId: newComplaint.id,
        ticketId: newComplaint.id,
        title: 'Complaint submitted successfully',
        message: `Your complaint "${data.title}" was routed directly to ${responsibleStaffName} (${responsibleStaffRole}).`,
        type: 'assignment',
        read: false,
        createdAt: now,
      },
      // 3. IT Department HOD Oversight Notice
      {
        id: `notif-${Date.now()}-hod`,
        tenantId: currentTenant.id,
        userId: 'staff-it-mathumitha',
        targetRole: 'coordinator',
        complaintId: newComplaint.id,
        ticketId: newComplaint.id,
        title: `IT Department Dispatch: ${newComplaint.id}`,
        message: `[${data.priority}] ${data.title} at ${data.location.building} routed to ${responsibleStaffName}.`,
        type: data.priority === 'Critical' ? 'urgent_alert' : 'assignment',
        read: false,
        createdAt: now,
      },
    ];

    setAllNotifications((prev) => [...newNotifications, ...prev]);

    playAudioChime('submit');
    broadcastSync('COMPLAINT_SUBMITTED', {
      ticketId: newComplaint.id,
      responsibleStaffName,
      responsibleStaffRole,
      reportedDepartment,
      responsibleDepartment,
      tenantId: currentTenant.id,
    });

    return newComplaint;
  };

  // 2. Staff: Accept Work (Status changes to Accepted)
  const acceptWork = async (complaintId: string): Promise<void> => {
    if (auth.isSupabaseMode) {
      const collegeId = auth.collegeId || currentTenant.id;
      await transitionSupabaseProblemStatus({
        collegeId,
        problemId: complaintId,
        newStatus: 'ACCEPTED',
        note: 'Work order accepted by staff.',
      });
      await refreshData();
      playAudioChime('alert');
      return;
    }

    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Analraj Sir';

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          status: 'In Progress',
          updatedAt: now,
          accepted_at: now,
          acceptedAt: now,
          started_at: now,
          startedAt: now,
          assignedTo: {
            ...c.assignedTo,
            department: c.department,
            staffName: actorName,
            staffId: currentUser?.id || 'staff',
            acceptedAt: now,
          },
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: 'In Progress',
              title: 'Complaint Accepted & In Progress',
              description: `Responsible staff member ${actorName} has accepted ticket ${complaintId}. Work is now In Progress.`,
              timestamp: now,
              actorName,
              actorRole: 'Staff',
            },
          ],
        };
      })
    );

    logAudit(complaintId, 'Complaint Accepted', 'Assigned', 'In Progress', `Accepted by ${actorName}`);

    // Notify student
    const comp = allComplaints.find((c) => c.id === complaintId);
    if (comp) {
      setAllNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          tenantId: currentTenant.id,
          userId: comp.reportedBy.id,
          targetRole: comp.reportedBy.role || 'student',
          complaintId,
          ticketId: complaintId,
          title: 'Complaint accepted.',
          message: `${actorName} accepted your complaint. Status is now In Progress.`,
          type: 'assignment',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);
    }

    playAudioChime('alert');
    broadcastSync('WORK_ACCEPTED', { complaintId, actorName, tenantId: currentTenant.id });
  };

  // 3. Staff: Start Work (Captures Before Photo)
  const startWork = async (
    complaintId: string,
    beforePhotoUrl?: string,
    note?: string
  ): Promise<void> => {
    if (auth.isSupabaseMode) {
      const collegeId = auth.collegeId || currentTenant.id;
      await transitionSupabaseProblemStatus({
        collegeId,
        problemId: complaintId,
        newStatus: 'IN_PROGRESS',
        note: note || 'Physical repair started.',
        evidencePhoto: beforePhotoUrl || undefined,
        evidenceType: 'before',
      });
      await refreshData();
      playAudioChime('alert');
      return;
    }

    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Analraj Sir';

    const beforePhoto: EvidencePhoto | undefined = beforePhotoUrl
      ? {
          id: `photo-before-${Date.now()}`,
          url: beforePhotoUrl,
          type: 'before',
          uploadedAt: now,
          uploadedBy: {
            id: currentUser?.id || 'staff',
            name: actorName,
            role: 'IT Staff',
          },
          notes: note || 'Pre-repair inspection photo captured using device camera',
        }
      : undefined;

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          status: 'In Progress',
          started_at: now,
          startedAt: now,
          beforePhoto: beforePhoto || c.beforePhoto,
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: 'In Progress',
              title: 'Work Commenced (In Progress)',
              description: note || `Technician ${actorName} commenced physical repair with before-condition photo proof.`,
              timestamp: now,
              actorName,
              actorRole: 'Staff',
              photoUrl: beforePhotoUrl,
            },
          ],
        };
      })
    );

    logAudit(complaintId, 'Work Commenced', 'Accepted', 'In Progress', note || `Commenced by ${actorName}`);

    // Notify student
    const comp = allComplaints.find((c) => c.id === complaintId);
    if (comp) {
      setAllNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          tenantId: currentTenant.id,
          userId: comp.reportedBy.id,
          targetRole: comp.reportedBy.role || 'student',
          complaintId,
          ticketId: complaintId,
          title: 'Complaint is now In Progress.',
          message: `${comp.department} technician ${actorName} has begun physical repair work.`,
          type: 'status_change',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);
    }

    playAudioChime('alert');
    broadcastSync('WORK_STARTED', { complaintId, tenantId: currentTenant.id });
  };

  // 4. Staff: Mark Completed (Requires After Photo for evidence)
  const completeWork = async (
    complaintId: string,
    afterPhotoUrl: string,
    summaryNote?: string
  ): Promise<void> => {
    if (auth.isSupabaseMode) {
      const collegeId = auth.collegeId || currentTenant.id;
      const resolvedNote = summaryNote || 'Physical repair completed and verified on-site.';
      await transitionSupabaseProblemStatus({
        collegeId,
        problemId: complaintId,
        newStatus: 'RESOLVED_BY_STAFF',
        note: summaryNote || 'Physical repair completed.',
        resolutionNotes: resolvedNote,
        evidencePhoto: afterPhotoUrl || undefined,
        evidenceType: 'after',
      });
      await transitionSupabaseProblemStatus({
        collegeId,
        problemId: complaintId,
        newStatus: 'AWAITING_CONFIRMATION',
        note: 'Submitted for reporter verification.',
        resolutionNotes: resolvedNote,
      });
      await refreshData();
      playAudioChime('success');
      return;
    }

    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Analraj Sir';

    const afterPhoto: EvidencePhoto = {
      id: `photo-after-${Date.now()}`,
      url: afterPhotoUrl,
      type: 'after',
      uploadedAt: now,
      uploadedBy: {
        id: currentUser?.id || 'staff',
        name: actorName,
        role: 'IT Staff',
      },
      notes: summaryNote || 'Post-repair verification photo showing resolved condition',
    };

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          status: 'Work Completed',
          completed_at: now,
          completedAt: now,
          resolutionDetails: summaryNote || 'Physical repair completed and verified on-site',
          resolutionProof: afterPhotoUrl,
          verificationStatus: 'Pending Verification',
          afterPhoto,
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: 'Work Completed',
              title: 'Work Completed — Awaiting Student Verification',
              description:
                summaryNote ||
                `Technician ${actorName} completed physical repair and uploaded post-work photo proof.`,
              timestamp: now,
              actorName,
              actorRole: 'Staff',
              photoUrl: afterPhotoUrl,
            },
          ],
        };
      })
    );

    logAudit(
      complaintId,
      'Work Completed',
      'In Progress',
      'Work Completed',
      summaryNote || 'After-photo uploaded by technician'
    );

    // Notify Student: Awaiting Verification!
    const comp = allComplaints.find((c) => c.id === complaintId);
    if (comp) {
      setAllNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          tenantId: currentTenant.id,
          userId: comp.reportedBy.id,
          targetRole: comp.reportedBy.role || 'student',
          complaintId,
          ticketId: complaintId,
          title: 'Complaint resolved.',
          message: `${actorName} marked the complaint as resolved. Resolution details and proof are saved. Please inspect and confirm whether the problem is fixed.`,
          type: 'verification_request',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);
    }

    playAudioChime('success');
    broadcastSync('WORK_COMPLETED', { complaintId, tenantId: currentTenant.id });
  };

  // 5. Student Verification: Confirm Fixed or Reopen
  const verifyStudentResolution = async (
    complaintId: string,
    isFixed: boolean,
    feedback?: StudentFeedback,
    reopenData?: { reason: string; photoUrl?: string }
  ): Promise<void> => {
    if (auth.isSupabaseMode) {
      const collegeId = auth.collegeId || currentTenant.id;
      await verifySupabaseProblemResolution({
        collegeId,
        problemId: complaintId,
        isFixed,
        feedback: isFixed
          ? feedback?.comment || 'Confirmed fixed by reporter.'
          : reopenData?.reason || 'Issue persists after repair.',
        reopenPhoto: !isFixed ? reopenData?.photoUrl : undefined,
      });
      await refreshData();
      playAudioChime(isFixed ? 'success' : 'alert');
      return;
    }

    const now = new Date().toISOString();
    const studentName = currentUser?.name || 'Student';

    if (isFixed) {
      // Confirmed fixed -> Status becomes RESOLVED / VERIFIED!
      setAllComplaints((prev) =>
        prev.map((c) => {
          if (c.id !== complaintId) return c;
          return {
            ...c,
            status: 'Resolved',
            verificationStatus: 'Verified',
            studentConfirmed: true,
            feedback: feedback || { rating: 5, comment: 'Problem completely resolved.', submittedAt: now },
            resolvedAt: now,
            resolved_at: now,
            verifiedAt: now,
            verified_at: now,
            updatedAt: now,
            timeline: [
              ...c.timeline,
              {
                id: `t-${Date.now()}`,
                status: 'Resolved',
                title: 'Resolution Verified by Student',
                description: `${studentName} verified the issue is completely resolved. Satisfaction rating: ${
                  feedback?.rating || 5
                }/5★. Final status: Resolved / Verified.`,
                timestamp: now,
                actorName: studentName,
                actorRole: 'Student',
              },
            ],
          };
        })
      );

      logAudit(
        complaintId,
        'Resolution Verified by Student',
        'Work Completed',
        'Resolved',
        `Student rating: ${feedback?.rating || 5}★`
      );

      const comp = allComplaints.find((c) => c.id === complaintId);
      const staffTargetId = comp?.assignedTo?.staffId || 'staff';

      setAllNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          tenantId: currentTenant.id,
          userId: staffTargetId,
          targetRole: 'staff',
          complaintId,
          ticketId: complaintId,
          title: 'Resolution Verified',
          message: `${studentName} verified the resolution. Final status is Resolved / Verified. Satisfaction rating: ${feedback?.rating || 5}★.`,
          type: 'resolution',
          read: false,
          createdAt: now,
        },
        {
          id: `notif-${Date.now()}-adm`,
          tenantId: currentTenant.id,
          userId: 'admin',
          targetRole: 'admin',
          complaintId,
          ticketId: complaintId,
          title: `Ticket ${complaintId} Closed (Verified)`,
          message: `${studentName} verified resolution. Status: RESOLVED.`,
          type: 'resolution',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);

      playAudioChime('success');
      broadcastSync('STUDENT_VERIFIED', { complaintId, isFixed: true, tenantId: currentTenant.id });
    } else {
      // Not Fixed -> Status becomes REOPENED!
      const reason = reopenData?.reason || 'Issue still persists despite repair notice.';

      setAllComplaints((prev) =>
        prev.map((c) => {
          if (c.id !== complaintId) return c;
          return {
            ...c,
            status: 'Reopened',
            reopenReason: reason,
            reopenPhotoUrl: reopenData?.photoUrl,
            updatedAt: now,
            timeline: [
              ...c.timeline,
              {
                id: `t-${Date.now()}`,
                status: 'Reopened',
                title: 'Ticket Reopened by Student',
                description: `Student verified that issue is still NOT fixed. Reason: ${reason}`,
                timestamp: now,
                actorName: studentName,
                actorRole: 'Student',
                photoUrl: reopenData?.photoUrl,
              },
            ],
          };
        })
      );

      logAudit(complaintId, 'Ticket Reopened by Student', 'Work Completed', 'Reopened', reason);

      setAllNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          tenantId: currentTenant.id,
          userId: 'staff',
          targetRole: 'staff',
          complaintId,
          ticketId: complaintId,
          title: `ALERT: Ticket ${complaintId} Reopened`,
          message: `${studentName} reported issue still persists. Reason: "${reason}". Immediate re-inspection required.`,
          type: 'urgent_alert',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);

      playAudioChime('alert');
      broadcastSync('STUDENT_VERIFIED', { complaintId, isFixed: false, tenantId: currentTenant.id });
    }
  };

  const confirmStudentResolution = async (complaintId: string): Promise<void> => {
    await verifyStudentResolution(complaintId, true);
  };

  // 6. Staff / Reporter: Transition Status via Validated Workflow RPCs
  const updateComplaintStatus = async (
    complaintId: string,
    newStatus: Status,
    note?: string,
    evidencePhoto?: string
  ): Promise<void> => {
    if (auth.isSupabaseMode) {
      const collegeId = auth.collegeId || currentTenant.id;
      const trimmedNote = note?.trim();

      if (newStatus === 'Accepted') {
        await transitionSupabaseProblemStatus({
          collegeId,
          problemId: complaintId,
          newStatus: 'ACCEPTED',
          note: trimmedNote || 'Work order accepted by staff.',
        });
      } else if (newStatus === 'In Progress') {
        await transitionSupabaseProblemStatus({
          collegeId,
          problemId: complaintId,
          newStatus: 'IN_PROGRESS',
          note: trimmedNote || 'Status updated to In Progress.',
          evidencePhoto: evidencePhoto || undefined,
          evidenceType: evidencePhoto ? 'before' : undefined,
        });
      } else if (newStatus === 'Work Completed' || newStatus === 'Student Verification') {
        if (!trimmedNote || trimmedNote.length < 3) {
          throw new Error(
            'Resolution notes (at least 3 characters) are required when marking work completed.'
          );
        }
        if (!evidencePhoto) {
          throw new Error(
            'Resolution proof photo (after-repair evidence) is required when marking work completed. Use Complete Work & Upload Evidence.'
          );
        }
        await transitionSupabaseProblemStatus({
          collegeId,
          problemId: complaintId,
          newStatus: 'RESOLVED_BY_STAFF',
          note: trimmedNote,
          resolutionNotes: trimmedNote,
          evidencePhoto,
          evidenceType: 'after',
        });
        await transitionSupabaseProblemStatus({
          collegeId,
          problemId: complaintId,
          newStatus: 'AWAITING_CONFIRMATION',
          note: 'Submitted for reporter verification.',
          resolutionNotes: trimmedNote,
        });
      } else if (newStatus === 'Resolved') {
        await verifySupabaseProblemResolution({
          collegeId,
          problemId: complaintId,
          isFixed: true,
          feedback: trimmedNote || 'Confirmed resolved by reporter.',
        });
      } else if (newStatus === 'Reopened') {
        if (!trimmedNote || trimmedNote.length < 3) {
          throw new Error('A reason (at least 3 characters) is required when reopening a complaint.');
        }
        await verifySupabaseProblemResolution({
          collegeId,
          problemId: complaintId,
          isFixed: false,
          feedback: trimmedNote,
          reopenPhoto: evidencePhoto || undefined,
        });
      } else if (newStatus === 'Assigned') {
        throw new Error(
          'Reassigning complaints must use the Assign Staff workflow so team and assignee rules are enforced.'
        );
      } else {
        throw new Error(
          `Direct transition to "${newStatus}" is not permitted by the workflow state machine.`
        );
      }

      await refreshData();
      return;
    }

    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Campus Administrator';
    const actorRole = currentUser?.role || 'admin';

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;

        return {
          ...c,
          status: newStatus,
          updatedAt: now,
          resolvedAt: newStatus === 'Resolved' ? now : c.resolvedAt,
          resolved_at: newStatus === 'Resolved' ? now : c.resolved_at,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: newStatus,
              title: `Status Changed to ${newStatus}`,
              description: note || `Ticket updated to ${newStatus} by ${actorName}`,
              timestamp: now,
              actorName,
              actorRole: actorRole.toUpperCase(),
            },
          ],
        };
      })
    );

    logAudit(complaintId, `Status Updated to ${newStatus}`, undefined, newStatus, note);
    broadcastSync('STATUS_UPDATED', { complaintId, newStatus, tenantId: currentTenant.id });
  };

  // 7. Admin / Coordinator: Assign Staff and Department
  const assignComplaint = async (
    complaintId: string,
    department: Department,
    staffName?: string,
    staffId?: string,
    team?: string,
    teamId?: string | null
  ): Promise<void> => {
    if (auth.isSupabaseMode) {
      const matchedUser =
        (staffId && collegeUsers.find((u) => u.id === staffId)) ||
        (staffName &&
          collegeUsers.find((u) =>
            u.full_name.toLowerCase().includes(staffName.toLowerCase())
          ));

      if (!matchedUser) {
        throw new Error(
          'Please select a valid registered staff user from the database before assigning.'
        );
      }

      const resolvedTeamId =
        teamId ??
        matchedUser.responsible_team_id ??
        (team &&
          supabaseRefs?.responsibleTeams.find((t) =>
            t.name.toLowerCase().includes(team.toLowerCase())
          )?.id) ??
        null;

      await assignSupabaseProblem({
        problemId: complaintId,
        assignedToUserId: matchedUser.id,
        teamId: resolvedTeamId,
        note: `Assigned to ${matchedUser.full_name}`,
      });
      await refreshData();
      playAudioChime('alert');
      return;
    }

    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Administrator';
    const assignedStaff = staffName || 'Analraj Sir';
    const assignedTeam = team || undefined;

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          department,
          responsibleDepartment: department,
          responsible_department_id: department,
          responsibleTeam: assignedTeam || c.responsibleTeam,
          responsible_team_id: assignedTeam || c.responsible_team_id,
          status: 'Assigned',
          assignedTo: {
            department,
            team: assignedTeam || c.responsibleTeam,
            staffName: assignedStaff,
            staffId: staffId || 'staff',
            assignedAt: now,
            assignedBy: actorName,
          },
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: 'Assigned',
              title: `Assigned to ${department}`,
              description: `Assigned to ${assignedStaff} (${department}${assignedTeam ? ` - ${assignedTeam}` : ''}) by ${actorName}.`,
              timestamp: now,
              actorName,
              actorRole: 'Coordinator/Admin',
            },
          ],
        };
      })
    );

    logAudit(
      complaintId,
      'Department / Staff Assignment',
      undefined,
      `${department} (${assignedStaff})`,
      `Assigned by ${actorName}`
    );

    // Real-time notification for staff
    setAllNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        tenantId: currentTenant.id,
        userId: staffId || 'staff',
        targetRole: 'staff',
        complaintId,
        ticketId: complaintId,
        title: `New Assignment: ${complaintId}`,
        message: `You were assigned ticket ${complaintId} by ${actorName}.`,
        type: 'assignment',
        read: false,
        createdAt: now,
      },
      ...prev,
    ]);

    playAudioChime('alert');
    broadcastSync('ASSIGNMENT_CHANGED', {
      complaintId,
      department,
      assignedStaff,
      tenantId: currentTenant.id,
    });
  };

  // 8. Override Priority
  const overridePriority = async (
    complaintId: string,
    newPriority: Priority,
    reason: string
  ): Promise<void> => {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new Error('Priority override justification must be at least 3 characters.');
    }

    if (auth.isSupabaseMode && !hasPermission(auth.canonicalRole, 'override_priority')) {
      throw new Error('Only coordinators, HODs, or administrators may override priority.');
    }

    const existing = allComplaints.find((c) => c.id === complaintId);
    if (!existing) {
      throw new Error('Complaint could not be found.');
    }
    if (existing.status === 'Resolved' || existing.status === 'Rejected') {
      throw new Error('Cannot override priority for a resolved or rejected complaint.');
    }
    if (existing.priority === newPriority) {
      throw new Error(`Complaint priority is already set to ${newPriority}.`);
    }

    const now = new Date().toISOString();
    const actorName = auth.profile?.name || currentUser?.name || 'Department Coordinator';
    const actorRole = auth.isSupabaseMode ? auth.canonicalRole : 'Coordinator';
    const newDeadline = calculateDeadline(newPriority);

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        const prevPriority = c.priority;

        return {
          ...c,
          priority: newPriority,
          sla: {
            ...c.sla,
            deadline: newDeadline,
            totalHours: slaRules[newPriority]?.maxResolutionHours || 24,
            isBreached: false,
          },
          priorityOverride: {
            previousPriority: prevPriority,
            newPriority,
            reason: trimmedReason,
            updatedBy: actorName,
            updatedAt: now,
          },
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: c.status,
              title: `Priority Adjusted: ${prevPriority} → ${newPriority}`,
              description: `Reason: ${trimmedReason} (by ${actorName})`,
              timestamp: now,
              actorName,
              actorRole,
            },
          ],
        };
      })
    );

    if (!auth.isSupabaseMode) {
      logAudit(complaintId, 'Priority Override', existing.priority, newPriority, trimmedReason);
      broadcastSync('PRIORITY_OVERRIDDEN', { complaintId, newPriority, tenantId: currentTenant.id });
    }
    playAudioChime('alert');
  };

  // 9. Add Staff Note
  const addStaffNote = async (
    complaintId: string,
    noteText: string,
    isInternal = false
  ): Promise<void> => {
    if (!noteText.trim()) return;
    if (auth.isSupabaseMode) {
      await addSupabaseComment({
        problemId: complaintId,
        comment: noteText.trim(),
        isInternalOnly: isInternal,
      });
      await refreshData();
      return;
    }

    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Staff Member';
    const actorRole =
      currentUser?.role === 'admin'
        ? 'Administrator'
        : currentUser?.role === 'coordinator'
        ? 'Coordinator'
        : 'Staff';

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          updatedAt: now,
          staffNotes: [
            ...(c.staffNotes || []),
            {
              id: `sn-${Date.now()}`,
              authorId: currentUser?.id || 'staff',
              authorName: actorName,
              authorRole: actorRole,
              text: noteText.trim(),
              createdAt: now,
              isInternal,
            },
          ],
        };
      })
    );

    broadcastSync('NOTE_ADDED', { complaintId, tenantId: currentTenant.id });
  };

  // 10. Merge to Existing Complaint (Duplicate Detection Flow)
  const mergeToExistingComplaint = (
    existingTicketId: string,
    studentId: string,
    studentName: string
  ) => {
    const now = new Date().toISOString();

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== existingTicketId) return c;
        const currentCount = c.affectedStudentsCount || 1;
        const updatedSubs = Array.from(new Set([...(c.subscriberStudentIds || []), studentId]));

        return {
          ...c,
          affectedStudentsCount: currentCount + 1,
          subscriberStudentIds: updatedSubs,
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: c.status,
              title: 'Duplicate Linked — Affected Students Updated',
              description: `Student ${studentName} reported identical symptoms at this location. Total affected students: ${
                currentCount + 1
              }.`,
              timestamp: now,
              actorName: studentName,
              actorRole: 'Student',
            },
          ],
        };
      })
    );

    logAudit(
      existingTicketId,
      'Duplicate Merged',
      undefined,
      `Affected Students: +1`,
      `Linked by ${studentName}`
    );

    playAudioChime('submit');
    broadcastSync('DUPLICATE_MERGED', { existingTicketId, studentName, tenantId: currentTenant.id });
  };

  // 11. Campus Incident Declaration
  const declareIncident = (data: {
    title: string;
    block: string;
    category: Category;
    severity: 'Critical' | 'High' | 'Medium';
    relatedTicketIds: string[];
    noticeMessage: string;
  }): CampusIncident => {
    const currentYear = new Date().getFullYear();
    const count = allIncidents.length + 1;
    const incId = `INC-${currentYear}-${String(count).padStart(3, '0')}`;
    const now = new Date().toISOString();

    const incident: CampusIncident = {
      id: incId,
      tenantId: currentTenant.id,
      title: data.title,
      block: data.block,
      category: data.category,
      severity: data.severity,
      status: 'Active',
      affectedCount: 25,
      relatedTicketIds: data.relatedTicketIds,
      declaredBy: `${currentUser?.name || 'Dean of Facilities'} (${currentTenant.shortName})`,
      declaredAt: now,
      noticeMessage: data.noticeMessage,
    };

    setAllIncidents((prev) => [incident, ...prev]);

    // Broadcast incident alert
    setAllNotifications((prev) => [
      {
        id: `notif-inc-${Date.now()}`,
        tenantId: currentTenant.id,
        userId: 'all',
        targetRole: 'all',
        title: `CAMPUS INCIDENT: ${incident.title}`,
        message: incident.noticeMessage,
        type: 'incident_alert',
        read: false,
        createdAt: now,
      },
      ...prev,
    ]);

    playAudioChime('alert');
    broadcastSync('INCIDENT_DECLARED', { incidentId: incId, tenantId: currentTenant.id });

    return incident;
  };

  // 12. Update SLA Rule
  const updateSlaRule = (priority: Priority, maxHours: number, warnHours: number) => {
    setSlaRules((prev) => ({
      ...prev,
      [priority]: {
        ...prev[priority],
        maxResolutionHours: maxHours,
        warnThresholdHours: warnHours,
      },
    }));
    broadcastSync('SLA_UPDATED', { priority, maxHours, tenantId: currentTenant.id });
  };

  // 13. Routing Rules Management
  const addRoutingRule = async (
    data: Omit<RoutingRule, 'id'> & {
      categoryId?: string | null;
      responsibleTeamId?: string;
      severity?: string | null;
    }
  ): Promise<RoutingRule> => {
    if (auth.isSupabaseMode) {
      const collegeId = auth.collegeId || currentTenant.id;
      const teamId =
        data.responsibleTeamId ||
        data.responsible_team_id ||
        supabaseRefs?.responsibleTeams.find((t) =>
          t.name.toLowerCase().includes((data.responsibleTeam || '').toLowerCase())
        )?.id ||
        supabaseRefs?.responsibleTeams[0]?.id;

      if (!collegeId || !teamId) {
        throw new Error('Missing active college or responsible team in Supabase.');
      }

      const categoryId =
        data.categoryId !== undefined
          ? data.categoryId
          : data.issue_category_id ||
            supabaseRefs?.categories.find((c) =>
              c.name.toLowerCase().includes(data.category.toLowerCase())
            )?.id ||
            null;

      const created = await createRoutingRuleRecord({
        collegeId,
        name: data.subCategory || data.description || `${data.category} → ${data.responsibleTeam}`,
        locationType: data.locationOverride?.buildingKeyword || null,
        categoryId,
        severity: data.severity ?? data.priority.toUpperCase(),
        responsibleTeamId: teamId,
        priority: data.priority === 'Critical' ? 1 : data.priority === 'High' ? 5 : 10,
      });

      await refreshData();
      playAudioChime('success');
      return {
        ...data,
        id: created.id,
      };
    }

    const newRule: RoutingRule = {
      ...data,
      id: `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    };
    setRoutingRules((prev) => [newRule, ...prev]);
    playAudioChime('success');
    broadcastSync('ROUTING_RULE_ADDED', { ruleId: newRule.id });
    return newRule;
  };

  const updateRoutingRule = async (
    id: string,
    updates: Partial<RoutingRule> & {
      categoryId?: string | null;
      responsibleTeamId?: string;
      severity?: string | null;
    }
  ): Promise<void> => {
    const existing = routingRules.find((r) => r.id === id);
    if (!existing) {
      throw new Error('Routing rule not found.');
    }

    const nextCategory = updates.category ?? existing.category;
    const nextPriority = updates.priority ?? existing.priority;
    const nextTeamName = updates.responsibleTeam ?? existing.responsibleTeam;
    const nextSubCategory =
      updates.subCategory !== undefined ? updates.subCategory : existing.subCategory;
    const nextDescription =
      updates.description !== undefined ? updates.description : existing.description;
    const nextLocationKeyword =
      updates.locationOverride !== undefined
        ? updates.locationOverride?.buildingKeyword || null
        : existing.locationOverride?.buildingKeyword || null;
    const nextIsActive =
      updates.isActive !== undefined
        ? updates.isActive
        : updates.is_active !== undefined
        ? updates.is_active
        : existing.isActive !== undefined
        ? existing.isActive
        : existing.is_active;

    if (auth.isSupabaseMode) {
      const teamId =
        updates.responsibleTeamId ||
        updates.responsible_team_id ||
        supabaseRefs?.responsibleTeams.find(
          (t) =>
            t.name.toLowerCase() === nextTeamName.toLowerCase() ||
            t.name.toLowerCase().includes(nextTeamName.toLowerCase())
        )?.id ||
        existing.responsible_team_id;

      if (!teamId) {
        throw new Error('Please select a valid responsible team in Supabase.');
      }

      const categoryId =
        updates.categoryId !== undefined
          ? updates.categoryId
          : updates.issue_category_id ??
            supabaseRefs?.categories.find((c) =>
              c.name.toLowerCase().includes(nextCategory.toLowerCase())
            )?.id ??
            existing.issue_category_id ??
            null;

      const ruleName =
        (nextSubCategory && nextSubCategory.trim()) ||
        (nextDescription && nextDescription.trim()) ||
        `${nextCategory} -> ${nextTeamName}`;

      await updateRoutingRuleRecord({
        ruleId: id,
        name: ruleName,
        locationType: nextLocationKeyword ? nextLocationKeyword.trim() : null,
        categoryId,
        severity: updates.severity ?? nextPriority.toUpperCase(),
        responsibleTeamId: teamId,
        priority: nextPriority === 'Critical' ? 1 : nextPriority === 'High' ? 5 : 10,
        isActive: nextIsActive,
      });

      await refreshData();
      playAudioChime('success');
      return;
    }

    setRoutingRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...updates } : r))
    );
    playAudioChime('success');
    broadcastSync('ROUTING_RULE_UPDATED', { ruleId: id });
  };

  const toggleRoutingRule = async (id: string): Promise<void> => {
    if (auth.isSupabaseMode) {
      const existing = routingRules.find((r) => r.id === id);
      if (!existing) return;
      await toggleRoutingRuleRecord(id, !existing.isActive);
      await refreshData();
      return;
    }
    setRoutingRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r))
    );
    broadcastSync('ROUTING_RULE_TOGGLED', { ruleId: id });
  };

  const deleteRoutingRule = async (id: string): Promise<void> => {
    if (auth.isSupabaseMode) {
      await deleteRoutingRuleRecord(id);
      await refreshData();
      return;
    }
    setRoutingRules((prev) => prev.filter((r) => r.id !== id));
    broadcastSync('ROUTING_RULE_DELETED', { ruleId: id });
  };

  // 14. Manual Department Reassignments & Approvals
  const requestReassignment = async (
    complaintId: string,
    toDepartment: string,
    toTeam: string,
    reason: string,
    options?: { toTeamId?: string; toStaffId?: string; toStaffName?: string }
  ): Promise<void> => {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 5) {
      throw new Error('Please provide a reassignment reason of at least 5 characters.');
    }

    const complaint = allComplaints.find((c) => c.id === complaintId);
    if (!complaint) {
      throw new Error('Complaint could not be found.');
    }
    if (
      complaint.status === 'Resolved' ||
      complaint.status === 'Work Completed' ||
      complaint.status === 'Rejected'
    ) {
      throw new Error(`Complaints in "${complaint.status}" status cannot be reassigned.`);
    }

    const fromDept = complaint.responsibleDepartment || complaint.department;
    if (
      toDepartment.trim().toLowerCase() === fromDept.trim().toLowerCase() &&
      toTeam.trim().toLowerCase() === (complaint.responsibleTeam || '').trim().toLowerCase()
    ) {
      throw new Error('Select a different target department or team for reassignment.');
    }

    const alreadyPending = reassignmentRequests.some(
      (r) =>
        r.complaintId === complaintId &&
        (r.status === 'Pending' || r.status === 'Pending Approval')
    );
    if (alreadyPending) {
      throw new Error('A reassignment request is already pending approval for this complaint.');
    }

    const now = new Date().toISOString();
    const actorName = auth.profile?.name || currentUser?.name || 'Department Admin';

    const resolvedTeamId =
      options?.toTeamId ||
      supabaseRefs?.responsibleTeams.find(
        (t) =>
          t.name.toLowerCase() === toTeam.toLowerCase() ||
          t.name.toLowerCase() === toDepartment.toLowerCase()
      )?.id;

    const req: ReassignmentRequest = {
      id: `reassign-${Date.now()}`,
      complaintId,
      ticketNumber: complaint.ticket_id || complaint.id,
      fromDepartment: fromDept,
      toDepartment,
      toTeam,
      toTeamId: resolvedTeamId,
      toStaffId: options?.toStaffId,
      toStaffName: options?.toStaffName,
      requestedBy: actorName,
      requestedAt: now,
      reason: trimmedReason,
      status: 'Pending',
    };

    setReassignmentRequests((prev) => [req, ...prev]);

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: c.status,
              title: `Reassignment Requested: ${fromDept} → ${toDepartment}`,
              description: `Requested by ${actorName}. Reason: "${trimmedReason}". Awaiting College Admin approval.`,
              timestamp: now,
              actorName,
              actorRole: auth.isSupabaseMode ? auth.canonicalRole : 'Department Admin',
            },
          ],
        };
      })
    );

    if (!auth.isSupabaseMode) {
      logAudit(
        complaintId,
        'Reassignment Requested',
        fromDept,
        `${toDepartment} (${toTeam})`,
        trimmedReason
      );

      // Notify College Admin in Demo mode
      setAllNotifications((prev) => [
        {
          id: `notif-${Date.now()}-adm`,
          tenantId: currentTenant.id,
          userId: 'admin',
          targetRole: 'admin',
          complaintId,
          ticketId: complaintId,
          title: `Reassignment Request: Ticket ${complaint.ticket_id || complaint.id}`,
          message: `${actorName} requested transfer from ${fromDept} to ${toDepartment} (${toTeam}). Reason: "${trimmedReason}"`,
          type: 'urgent_alert',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);
      broadcastSync('REASSIGNMENT_REQUESTED', { requestId: req.id, complaintId });
    }

    playAudioChime('alert');
  };

  const approveReassignment = async (
    requestId: string,
    notes?: string,
    overrideAssignee?: { staffId?: string; teamId?: string }
  ): Promise<void> => {
    const req = reassignmentRequests.find((r) => r.id === requestId);
    if (!req || (req.status !== 'Pending' && req.status !== 'Pending Approval')) {
      throw new Error('This reassignment request is no longer pending.');
    }

    const trimmedNotes = notes?.trim();
    const now = new Date().toISOString();
    const actorName = auth.profile?.name || currentUser?.name || 'College Administrator';

    if (auth.isSupabaseMode) {
      if (
        !hasPermission(auth.canonicalRole, 'assign_staff') &&
        !hasPermission(auth.canonicalRole, 'reassign_department')
      ) {
        throw new Error('Only coordinators, HODs, or administrators may approve reassignments.');
      }

      const targetTeamId =
        overrideAssignee?.teamId ||
        req.toTeamId ||
        supabaseRefs?.responsibleTeams.find(
          (t) =>
            t.name.toLowerCase() === req.toTeam.toLowerCase() ||
            t.name.toLowerCase() === req.toDepartment.toLowerCase()
        )?.id ||
        null;

      const targetStaffId =
        overrideAssignee?.staffId ||
        req.toStaffId ||
        (targetTeamId
          ? collegeUsers.find(
              (u) =>
                u.responsible_team_id === targetTeamId &&
                u.role.toUpperCase() !== 'STUDENT'
            )?.id
          : undefined) ||
        collegeUsers.find(
          (u) =>
            u.role.toUpperCase() === 'RESPONSIBLE_STAFF' ||
            u.role.toUpperCase() === 'TECHNICIAN'
        )?.id;

      if (!targetStaffId) {
        throw new Error(
          'Select an eligible target staff member before approving reassignment in Supabase mode.'
        );
      }

      await assignSupabaseProblem({
        problemId: req.complaintId,
        assignedToUserId: targetStaffId,
        teamId: targetTeamId,
        note: trimmedNotes
          ? `Reassignment approved (${req.fromDepartment} -> ${req.toDepartment}): ${trimmedNotes}`
          : `Reassignment approved (${req.fromDepartment} -> ${req.toDepartment}): ${req.reason}`,
      });

      setReassignmentRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'Approved',
                approvedBy: actorName,
                approvedAt: now,
                reviewedBy: actorName,
                reviewedAt: now,
                notes: trimmedNotes,
              }
            : r
        )
      );

      await refreshData();
      playAudioChime('success');
      return;
    }

    setReassignmentRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Approved',
              approvedBy: actorName,
              approvedAt: now,
              reviewedBy: actorName,
              reviewedAt: now,
              notes: trimmedNotes,
            }
          : r
      )
    );

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== req.complaintId) return c;
        const handoff: DepartmentHandoff = {
          id: `handoff-${Date.now()}`,
          complaint_id: c.ticket_id || c.id,
          from_department: c.responsibleDepartment || c.department,
          fromDepartment: c.responsibleDepartment || c.department,
          to_department: req.toDepartment,
          toDepartment: req.toDepartment,
          to_team: req.toTeam,
          toTeam: req.toTeam,
          reason: `Reassignment approved by Admin: ${trimmedNotes || req.reason}`,
          status: 'Transferred',
          initiated_by: actorName,
          initiatedBy: actorName,
          routed_at: now,
          created_at: now,
          timestamp: now,
        };

        return {
          ...c,
          department: req.toDepartment as Department,
          responsible_department_id: req.toDepartment,
          responsibleDepartment: req.toDepartment,
          responsible_team_id: req.toTeam,
          responsibleTeam: req.toTeam,
          isCrossDepartment: true,
          status: 'Assigned',
          assignedTo: {
            department: req.toDepartment as Department,
            team: req.toTeam,
            assignedAt: now,
            assignedBy: actorName,
          },
          handoffs: [...(c.handoffs || []), handoff],
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: 'Assigned',
              title: `Reassignment Approved: Transferred to ${req.toDepartment}`,
              description: `Admin ${actorName} approved transfer to ${req.toDepartment} (${req.toTeam}). ${trimmedNotes ? `Note: ${trimmedNotes}` : ''}`,
              timestamp: now,
              actorName,
              actorRole: 'College Admin',
            },
          ],
        };
      })
    );

    logAudit(
      req.complaintId,
      'Reassignment Approved',
      req.fromDepartment,
      `${req.toDepartment} (${req.toTeam})`,
      trimmedNotes || req.reason
    );

    setAllNotifications((prev) => [
      {
        id: `notif-${Date.now()}-dest`,
        tenantId: currentTenant.id,
        userId: `admin-${req.toDepartment.toLowerCase().replace(/\s+/g, '-')}`,
        targetRole: 'admin',
        complaintId: req.complaintId,
        ticketId: req.complaintId,
        title: `Reassigned Ticket Received: ${req.complaintId}`,
        message: `Ticket transferred from ${req.fromDepartment} to your department (${req.toDepartment}). Action required.`,
        type: 'assignment',
        read: false,
        createdAt: now,
      },
      ...prev,
    ]);

    playAudioChime('success');
    broadcastSync('REASSIGNMENT_APPROVED', { requestId, complaintId: req.complaintId });
  };

  const rejectReassignment = async (requestId: string, notes?: string): Promise<void> => {
    const req = reassignmentRequests.find((r) => r.id === requestId);
    if (!req || (req.status !== 'Pending' && req.status !== 'Pending Approval')) {
      throw new Error('This reassignment request is no longer pending.');
    }

    if (
      auth.isSupabaseMode &&
      !hasPermission(auth.canonicalRole, 'assign_staff') &&
      !hasPermission(auth.canonicalRole, 'reassign_department')
    ) {
      throw new Error('Only coordinators, HODs, or administrators may reject reassignments.');
    }

    const trimmedNotes = notes?.trim();
    const now = new Date().toISOString();
    const actorName = auth.profile?.name || currentUser?.name || 'College Administrator';

    setReassignmentRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Rejected',
              approvedBy: actorName,
              approvedAt: now,
              reviewedBy: actorName,
              reviewedAt: now,
              notes: trimmedNotes || 'Rejected by administrator',
            }
          : r
      )
    );

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== req.complaintId) return c;
        return {
          ...c,
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: c.status,
              title: `Reassignment Rejected by Admin`,
              description: `Transfer to ${req.toDepartment} was rejected. Note: ${trimmedNotes || 'Retained in current department'}.`,
              timestamp: now,
              actorName,
              actorRole: auth.isSupabaseMode ? auth.canonicalRole : 'College Admin',
            },
          ],
        };
      })
    );

    if (!auth.isSupabaseMode) {
      logAudit(
        req.complaintId,
        'Reassignment Rejected',
        req.fromDepartment,
        req.fromDepartment,
        trimmedNotes || 'Rejected by Admin'
      );
      broadcastSync('REASSIGNMENT_REJECTED', { requestId, complaintId: req.complaintId });
    }

    playAudioChime('alert');
  };

  const directReassign = async (
    complaintId: string,
    toDepartment: string,
    toTeam: string,
    reason: string,
    options?: { toTeamId?: string; toStaffId?: string }
  ): Promise<void> => {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 5) {
      throw new Error('Please provide a reassignment reason of at least 5 characters.');
    }

    const complaint = allComplaints.find((c) => c.id === complaintId);
    if (!complaint) {
      throw new Error('Complaint could not be found.');
    }
    if (
      complaint.status === 'Resolved' ||
      complaint.status === 'Work Completed' ||
      complaint.status === 'Rejected'
    ) {
      throw new Error(`Complaints in "${complaint.status}" status cannot be reassigned.`);
    }

    if (auth.isSupabaseMode) {
      if (
        !hasPermission(auth.canonicalRole, 'assign_staff') &&
        !hasPermission(auth.canonicalRole, 'reassign_department')
      ) {
        throw new Error('Only coordinators, HODs, or administrators may reassign complaints.');
      }

      const targetTeamId =
        options?.toTeamId ||
        supabaseRefs?.responsibleTeams.find(
          (t) =>
            t.name.toLowerCase() === toTeam.toLowerCase() ||
            t.name.toLowerCase() === toDepartment.toLowerCase()
        )?.id ||
        null;

      const targetStaffId =
        options?.toStaffId ||
        (targetTeamId
          ? collegeUsers.find(
              (u) =>
                u.responsible_team_id === targetTeamId &&
                u.role.toUpperCase() !== 'STUDENT'
            )?.id
          : undefined) ||
        collegeUsers.find(
          (u) =>
            u.role.toUpperCase() === 'RESPONSIBLE_STAFF' ||
            u.role.toUpperCase() === 'TECHNICIAN'
        )?.id;

      if (!targetStaffId) {
        throw new Error('Please select a registered staff member for direct reassignment.');
      }

      await assignSupabaseProblem({
        problemId: complaintId,
        assignedToUserId: targetStaffId,
        teamId: targetTeamId,
        note: `Direct reassign (${toDepartment} - ${toTeam}): ${trimmedReason}`,
      });

      await refreshData();
      playAudioChime('success');
      return;
    }

    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'College Administrator';

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        const prevDept = c.responsibleDepartment || c.department;
        const handoff: DepartmentHandoff = {
          id: `handoff-${Date.now()}`,
          complaint_id: c.ticket_id || c.id,
          from_department: prevDept,
          fromDepartment: prevDept,
          to_department: toDepartment,
          toDepartment,
          to_team: toTeam,
          toTeam,
          reason: `Direct reassign by Admin: ${trimmedReason}`,
          status: 'Transferred',
          initiated_by: actorName,
          initiatedBy: actorName,
          routed_at: now,
          created_at: now,
          timestamp: now,
        };

        return {
          ...c,
          department: toDepartment as Department,
          responsible_department_id: toDepartment,
          responsibleDepartment: toDepartment,
          responsible_team_id: toTeam,
          responsibleTeam: toTeam,
          isCrossDepartment: true,
          status: 'Assigned',
          assignedTo: {
            department: toDepartment as Department,
            team: toTeam,
            assignedAt: now,
            assignedBy: actorName,
          },
          handoffs: [...(c.handoffs || []), handoff],
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: 'Assigned',
              title: `Admin Reassigned: ${prevDept} → ${toDepartment}`,
              description: `Transferred to ${toDepartment} (${toTeam}) by ${actorName}. Reason: "${trimmedReason}"`,
              timestamp: now,
              actorName,
              actorRole: 'College Admin',
            },
          ],
        };
      })
    );

    logAudit(
      complaintId,
      'Direct Reassignment',
      undefined,
      `${toDepartment} (${toTeam})`,
      trimmedReason
    );

    playAudioChime('success');
    broadcastSync('DIRECT_REASSIGNMENT', { complaintId, toDepartment, toTeam });
  };

  // 15. Multi-Department Collaboration
  const addComplaintCollaborator = (
    complaintId: string,
    department: string,
    team: string,
    role: 'Primary' | 'Secondary' | 'Support' = 'Secondary'
  ) => {
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Administrator';

    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        const existing = c.collaboratingDepartments || [];
        if (existing.some((collab) => collab.departmentName === department || collab.department_id === department)) {
          return c;
        }
        const newCollab: ComplaintCollaborator = {
          complaint_id: c.ticket_id || c.id,
          department_id: department,
          departmentName: department,
          teamName: team,
          role,
          status: 'Active',
          assignedAt: now,
        };

        return {
          ...c,
          collaboratingDepartments: [...existing, newCollab],
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: c.status,
              title: `Collaborator Added: ${department} (${team})`,
              description: `Added as ${role} responding department by ${actorName}.`,
              timestamp: now,
              actorName,
              actorRole: 'Coordinator/Admin',
            },
          ],
        };
      })
    );

    logAudit(
      complaintId,
      'Collaborator Added',
      undefined,
      `${department} (${team})`,
      `Role: ${role}`
    );

    broadcastSync('COLLABORATOR_ADDED', { complaintId, department, team });
  };

  const removeComplaintCollaborator = (complaintId: string, departmentId: string) => {
    setAllComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          collaboratingDepartments: (c.collaboratingDepartments || []).filter(
            (collab) => collab.department_id !== departmentId && collab.departmentName !== departmentId
          ),
          updatedAt: new Date().toISOString(),
        };
      })
    );
    broadcastSync('COLLABORATOR_REMOVED', { complaintId, departmentId });
  };

  // 16. Notifications Helpers
  const markNotificationAsRead = async (notificationId: string): Promise<void> => {
    if (auth.isSupabaseMode) {
      await markSupabaseNotificationRead(notificationId);
      setAllNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
      return;
    }
    setAllNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsAsRead = async (): Promise<void> => {
    if (auth.isSupabaseMode) {
      if (!auth.profile?.id) return;
      await markAllSupabaseNotificationsRead(auth.profile.id);
      setAllNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      return;
    }
    setAllNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadNotificationCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  // 17. Reset Demo Data
  const resetDemoData = () => {
    if (auth.isSupabaseMode) {
      void refreshData();
      return;
    }
    localStorage.removeItem(STORAGE_KEYS.COMPLAINTS);
    localStorage.removeItem(STORAGE_KEYS.NOTIFICATIONS);
    localStorage.removeItem(STORAGE_KEYS.AUDIT_LOGS);
    localStorage.removeItem(STORAGE_KEYS.INCIDENTS);
    localStorage.removeItem(STORAGE_KEYS.LOCATIONS);
    localStorage.removeItem(STORAGE_KEYS.TENANTS);
    localStorage.removeItem(STORAGE_KEYS.CURRENT_TENANT);
    localStorage.removeItem(STORAGE_KEYS.ROUTING_RULES);
    localStorage.removeItem(STORAGE_KEYS.REASSIGNMENTS);

    setTenants(SYSTEM_TENANTS);
    setCurrentTenantId(DEFAULT_TENANT_ID);
    setAllComplaints(INITIAL_COMPLAINTS);
    setCampusLocations(INITIAL_MAM_LOCATIONS);
    setAllNotifications(INITIAL_NOTIFICATIONS);
    setAllAuditLogs(INITIAL_AUDIT_LOGS);
    setAllIncidents(INITIAL_INCIDENTS);
    setSlaRules(INITIAL_SLA_RULES);
    setRoutingRules(INITIAL_ROUTING_RULES);
    setReassignmentRequests(INITIAL_REASSIGNMENT_REQUESTS);
    setActiveRole('student');
    setCurrentUser({ ...DEMO_USERS.student, tenantId: DEFAULT_TENANT_ID });

    playAudioChime('success');
    broadcastSync('DEMO_RESET', { tenantId: DEFAULT_TENANT_ID });
  };

  const getComplaintById = (id: string): Complaint | undefined => {
    return allComplaints.find((c) => c.id === id);
  };

  return (
    <AppContext.Provider
      value={{
        tenants,
        currentTenant,
        switchTenant,
        registerNewTenant,
        updateTenantStatus,

        campusLocations: tenantLocations,
        addCampusLocation,
        deleteCampusLocation,

        supabaseRefs,
        collegeUsers,
        isDataLoading,
        dataError,
        refreshData,
        updateUserRole,

        currentUser,
        activeRole,
        switchRole,
        switchStaffUser,
        loginAs,
        logout,

        complaints,
        allComplaints,
        notifications,
        auditLogs,
        incidents,
        slaRules,
        unreadNotificationCount,
        isRealtimeConnected,
        lastSyncTimestamp,

        routingRules,
        addRoutingRule,
        updateRoutingRule,
        toggleRoutingRule,
        deleteRoutingRule,

        reassignmentRequests,
        requestReassignment,
        approveReassignment,
        rejectReassignment,
        directReassign,

        addComplaintCollaborator,
        removeComplaintCollaborator,

        isAudioMuted,
        toggleAudioMute,
        playAudioChime,

        submitComplaint,
        acceptWork,
        startWork,
        completeWork,
        verifyStudentResolution,
        confirmStudentResolution,

        updateComplaintStatus,
        assignComplaint,
        overridePriority,
        addStaffNote,
        mergeToExistingComplaint,

        declareIncident,
        updateSlaRule,

        markNotificationAsRead,
        markAllNotificationsAsRead,

        resetDemoData,
        getComplaintById,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
