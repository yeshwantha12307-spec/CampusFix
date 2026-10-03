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
  }) => CampusLocationConfig;
  deleteCampusLocation: (locationId: string) => void;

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
  addRoutingRule: (data: Omit<RoutingRule, 'id'>) => RoutingRule;
  updateRoutingRule: (id: string, updates: Partial<RoutingRule>) => void;
  toggleRoutingRule: (id: string) => void;
  deleteRoutingRule: (id: string) => void;

  // Manual Reassignments & Approvals
  reassignmentRequests: ReassignmentRequest[];
  requestReassignment: (complaintId: string, toDepartment: string, toTeam: string, reason: string) => void;
  approveReassignment: (requestId: string, notes?: string) => void;
  rejectReassignment: (requestId: string, notes?: string) => void;
  directReassign: (complaintId: string, toDepartment: string, toTeam: string, reason: string) => void;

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
  }) => Complaint;

  acceptWork: (complaintId: string) => void;
  startWork: (complaintId: string, beforePhotoUrl?: string, note?: string) => void;
  completeWork: (complaintId: string, afterPhotoUrl: string, summaryNote?: string) => void;
  verifyStudentResolution: (
    complaintId: string,
    isFixed: boolean,
    feedback?: StudentFeedback,
    reopenData?: { reason: string; photoUrl?: string }
  ) => void;
  confirmStudentResolution: (complaintId: string) => void;

  updateComplaintStatus: (complaintId: string, newStatus: Status, note?: string) => void;
  assignComplaint: (complaintId: string, department: Department, staffName?: string, staffId?: string, team?: string) => void;
  overridePriority: (complaintId: string, newPriority: Priority, reason: string) => void;
  addStaffNote: (complaintId: string, noteText: string, isInternal?: boolean) => void;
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
  markNotificationAsRead: (notificationId: string) => void;
  markAllNotificationsAsRead: () => void;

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
  // 1. Tenants List
  const [tenants, setTenants] = useState<Tenant[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TENANTS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse tenants', e);
    }
    return SYSTEM_TENANTS;
  });

  // 2. Currently Selected Tenant (Defaults to M.A.M. CET demo)
  const [currentTenantId, setCurrentTenantId] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_TENANT);
    return saved || DEFAULT_TENANT_ID;
  });

  const currentTenant = useMemo(() => {
    return tenants.find((t) => t.id === currentTenantId) || tenants[0] || SYSTEM_TENANTS[0];
  }, [tenants, currentTenantId]);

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
  const [activeRole, setActiveRole] = useState<UserRole>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_ROLE);
    return (saved as UserRole) || 'student';
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const baseUser = DEMO_USERS[activeRole] || DEMO_USERS.student;
    return {
      ...baseUser,
      tenantId: currentTenantId,
    };
  });

  // 5. Configurable Campus Locations (Admin -> Locations)
  const [campusLocations, setCampusLocations] = useState<CampusLocationConfig[]>(() => {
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
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.REASSIGNMENTS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse reassignment requests', e);
    }
    return INITIAL_REASSIGNMENT_REQUESTS;
  });

  const [isRealtimeConnected, setIsRealtimeConnected] = useState<boolean>(true);
  const [lastSyncTimestamp, setLastSyncTimestamp] = useState<string>(new Date().toISOString());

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

  // Cross-Tab Real-time Synchronization Listener
  useEffect(() => {
    if (!broadcastChannel) return;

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
  }, [currentTenant.id, playAudioChime]);

  // Persistence to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TENANTS, JSON.stringify(tenants));
  }, [tenants]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CURRENT_TENANT, currentTenantId);
  }, [currentTenantId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(allComplaints));
  }, [allComplaints]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LOCATIONS, JSON.stringify(campusLocations));
  }, [campusLocations]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(allNotifications));
  }, [allNotifications]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(allAuditLogs));
  }, [allAuditLogs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.INCIDENTS, JSON.stringify(allIncidents));
  }, [allIncidents]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SLA_RULES, JSON.stringify(slaRules));
  }, [slaRules]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ROUTING_RULES, JSON.stringify(routingRules));
  }, [routingRules]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.REASSIGNMENTS, JSON.stringify(reassignmentRequests));
  }, [reassignmentRequests]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, activeRole);
  }, [activeRole]);

  // Section 9: Real-Time SLA Escalation Monitor (Database state & actual timestamps)
  useEffect(() => {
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
  }, [playAudioChime]);

  // Tenant Switching
  const switchTenant = (tenantId: string) => {
    const target = tenants.find((t) => t.id === tenantId);
    if (!target) return;

    setCurrentTenantId(tenantId);
    localStorage.setItem(STORAGE_KEYS.CURRENT_TENANT, tenantId);

    // Update currentUser context to reflect new tenant
    setCurrentUser((prev) => (prev ? { ...prev, tenantId } : null));

    broadcastSync('TENANT_SWITCHED', { tenantId });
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
  const addCampusLocation = (data: {
    building: string;
    floor: string;
    room: string;
    type: CampusLocationConfig['type'];
    description?: string;
  }): CampusLocationConfig => {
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

  const deleteCampusLocation = (locationId: string) => {
    setCampusLocations((prev) => prev.filter((l) => l.id !== locationId));
    broadcastSync('LOCATION_DELETED', { locationId });
  };

  // Auth Functions
  const loginAs = (role: UserRole, customUser?: Partial<User>) => {
    setActiveRole(role);
    const baseUser = DEMO_USERS[role] || DEMO_USERS.student;
    setCurrentUser({
      ...baseUser,
      tenantId: currentTenant.id,
      ...customUser,
    });
  };

  const logout = () => {
    setCurrentUser(null);
  };

  const switchStaffUser = (userKey: string) => {
    const targetUser = (DEMO_USERS as any)[userKey] || DEMO_USERS.analraj;
    setActiveRole(targetUser.role);
    setCurrentUser({
      ...targetUser,
      tenantId: currentTenant.id,
    });
    playAudioChime('alert');
  };

  const switchRole = (role: UserRole) => {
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

  // 1. Submit Problem (Creates globally unique ticket with tenant code e.g. CF-MAM-2026-000004)
  const submitComplaint = (data: {
    title: string;
    description: string;
    location: { campus?: string; building: string; floor: string; room: string; qrCodeScanned?: string };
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
  }): Complaint => {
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
          `Intelligently routed to ${responsibleStaffName} (${responsibleStaffRole}): ${itMatch.matchedRule}`,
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

  // 2. Staff: Accept Work (Status changes to In Progress)
  const acceptWork = (complaintId: string) => {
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
  const startWork = (complaintId: string, beforePhotoUrl?: string, note?: string) => {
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
  const completeWork = (complaintId: string, afterPhotoUrl: string, summaryNote?: string) => {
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
  const verifyStudentResolution = (
    complaintId: string,
    isFixed: boolean,
    feedback?: StudentFeedback,
    reopenData?: { reason: string; photoUrl?: string }
  ) => {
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

  const confirmStudentResolution = (complaintId: string) => {
    verifyStudentResolution(complaintId, true);
  };

  // 6. Admin: Update Status Directly
  const updateComplaintStatus = (complaintId: string, newStatus: Status, note?: string) => {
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
  const assignComplaint = (
    complaintId: string,
    department: Department,
    staffName?: string,
    staffId?: string,
    team?: string
  ) => {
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
  const overridePriority = (complaintId: string, newPriority: Priority, reason: string) => {
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Department Coordinator';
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
            reason,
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
              description: `Reason: ${reason} (by ${actorName})`,
              timestamp: now,
              actorName,
              actorRole: 'Coordinator',
            },
          ],
        };
      })
    );

    logAudit(complaintId, 'Priority Override', undefined, newPriority, reason);
    broadcastSync('PRIORITY_OVERRIDDEN', { complaintId, newPriority, tenantId: currentTenant.id });
  };

  // 9. Add Staff Note
  const addStaffNote = (complaintId: string, noteText: string, isInternal = false) => {
    if (!noteText.trim()) return;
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
  const addRoutingRule = (data: Omit<RoutingRule, 'id'>): RoutingRule => {
    const newRule: RoutingRule = {
      ...data,
      id: `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    };
    setRoutingRules((prev) => [newRule, ...prev]);
    playAudioChime('success');
    broadcastSync('ROUTING_RULE_ADDED', { ruleId: newRule.id });
    return newRule;
  };

  const updateRoutingRule = (id: string, updates: Partial<RoutingRule>) => {
    setRoutingRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...updates } : r))
    );
    broadcastSync('ROUTING_RULE_UPDATED', { ruleId: id });
  };

  const toggleRoutingRule = (id: string) => {
    setRoutingRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r))
    );
    broadcastSync('ROUTING_RULE_TOGGLED', { ruleId: id });
  };

  const deleteRoutingRule = (id: string) => {
    setRoutingRules((prev) => prev.filter((r) => r.id !== id));
    broadcastSync('ROUTING_RULE_DELETED', { ruleId: id });
  };

  // 14. Manual Department Reassignments & Approvals
  const requestReassignment = (
    complaintId: string,
    toDepartment: string,
    toTeam: string,
    reason: string
  ) => {
    const complaint = allComplaints.find((c) => c.id === complaintId);
    if (!complaint) return;
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Department Admin';
    const fromDept = complaint.responsibleDepartment || complaint.department;

    const req: ReassignmentRequest = {
      id: `reassign-${Date.now()}`,
      complaintId,
      ticketNumber: complaint.ticket_id || complaint.id,
      fromDepartment: fromDept,
      toDepartment,
      toTeam,
      requestedBy: actorName,
      requestedAt: now,
      reason,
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
              description: `Requested by ${actorName}. Reason: "${reason}". Awaiting College Admin approval.`,
              timestamp: now,
              actorName,
              actorRole: 'Department Admin',
            },
          ],
        };
      })
    );

    logAudit(
      complaintId,
      'Reassignment Requested',
      fromDept,
      `${toDepartment} (${toTeam})`,
      reason
    );

    // Notify College Admin
    setAllNotifications((prev) => [
      {
        id: `notif-${Date.now()}-adm`,
        tenantId: currentTenant.id,
        userId: 'admin',
        targetRole: 'admin',
        complaintId,
        ticketId: complaintId,
        title: `Reassignment Request: Ticket ${complaint.ticket_id || complaint.id}`,
        message: `${actorName} requested transfer from ${fromDept} to ${toDepartment} (${toTeam}). Reason: "${reason}"`,
        type: 'urgent_alert',
        read: false,
        createdAt: now,
      },
      ...prev,
    ]);

    playAudioChime('alert');
    broadcastSync('REASSIGNMENT_REQUESTED', { requestId: req.id, complaintId });
  };

  const approveReassignment = (requestId: string, notes?: string) => {
    const req = reassignmentRequests.find((r) => r.id === requestId);
    if (!req || req.status !== 'Pending') return;
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'College Administrator';

    setReassignmentRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Approved',
              approvedBy: actorName,
              approvedAt: now,
              notes,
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
          reason: `Reassignment approved by Admin: ${notes || req.reason}`,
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
              description: `Admin ${actorName} approved transfer to ${req.toDepartment} (${req.toTeam}). ${notes ? `Note: ${notes}` : ''}`,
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
      notes || req.reason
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

  const rejectReassignment = (requestId: string, notes?: string) => {
    const req = reassignmentRequests.find((r) => r.id === requestId);
    if (!req || req.status !== 'Pending') return;
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'College Administrator';

    setReassignmentRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Rejected',
              approvedBy: actorName,
              approvedAt: now,
              notes: notes || 'Rejected by administrator',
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
              description: `Transfer to ${req.toDepartment} was rejected. Note: ${notes || 'Retained in current department'}.`,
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
      'Reassignment Rejected',
      req.fromDepartment,
      req.fromDepartment,
      notes || 'Rejected by Admin'
    );

    playAudioChime('alert');
    broadcastSync('REASSIGNMENT_REJECTED', { requestId, complaintId: req.complaintId });
  };

  const directReassign = (
    complaintId: string,
    toDepartment: string,
    toTeam: string,
    reason: string
  ) => {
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
          reason: `Direct reassign by Admin: ${reason}`,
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
              description: `Transferred to ${toDepartment} (${toTeam}) by ${actorName}. Reason: "${reason}"`,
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
      reason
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
  const markNotificationAsRead = (notificationId: string) => {
    setAllNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsAsRead = () => {
    setAllNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadNotificationCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  // 17. Reset Demo Data
  const resetDemoData = () => {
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
