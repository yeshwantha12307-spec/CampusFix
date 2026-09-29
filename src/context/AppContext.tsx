import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import {
  AuditLogEntry,
  CampusIncident,
  Category,
  Complaint,
  ComplaintImage,
  Department,
  EvidencePhoto,
  NotificationItem,
  Priority,
  SLARule,
  Status,
  StudentFeedback,
  User,
  UserRole,
} from '../types';
import {
  CAMPUS_HOTSPOTS,
  DEMO_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_COMPLAINTS,
  INITIAL_INCIDENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SLA_RULES,
} from '../data/mockData';

interface AppContextType {
  currentUser: User | null;
  activeRole: UserRole;
  complaints: Complaint[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
  incidents: CampusIncident[];
  slaRules: Record<Priority, SLARule>;
  unreadNotificationCount: number;
  isRealtimeConnected: boolean;
  lastSyncTimestamp: string;

  // Auth & Roles
  loginAs: (role: UserRole) => void;
  logout: () => void;
  switchRole: (role: UserRole) => void;

  // Complaint Lifecycle
  submitComplaint: (data: {
    title: string;
    description: string;
    location: { campus?: string; building: string; floor: string; room: string; qrCodeScanned?: string };
    category: Category;
    subCategory?: string;
    department: Department;
    priority: Priority;
    severity: number;
    confidence: number;
    aiSummary: string;
    aiRecommendation: string;
    sentiment: Complaint['sentiment'];
    imageUrl?: string;
    images?: ComplaintImage[];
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
  assignComplaint: (complaintId: string, department: Department, staffName?: string, staffId?: string) => void;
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
  COMPLAINTS: 'campusfix_complaints_v3',
  NOTIFICATIONS: 'campusfix_notifications_v3',
  ACTIVE_ROLE: 'campusfix_role_v3',
  AUDIT_LOGS: 'campusfix_audit_logs_v3',
  INCIDENTS: 'campusfix_incidents_v3',
  SLA_RULES: 'campusfix_sla_rules_v3',
};

// BroadcastChannel for cross-tab instantaneous real-time sync
const broadcastChannel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel('campusfix_realtime_sync')
    : null;

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRole, setActiveRole] = useState<UserRole>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_ROLE);
    return (saved as UserRole) || 'student';
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    return DEMO_USERS[activeRole] || DEMO_USERS.student;
  });

  const [complaints, setComplaints] = useState<Complaint[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.COMPLAINTS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse complaints', e);
    }
    return INITIAL_COMPLAINTS;
  });

  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse notifications', e);
    }
    return INITIAL_NOTIFICATIONS;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse audit logs', e);
    }
    return INITIAL_AUDIT_LOGS;
  });

  const [incidents, setIncidents] = useState<CampusIncident[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.INCIDENTS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse incidents', e);
    }
    return INITIAL_INCIDENTS;
  });

  const [slaRules, setSlaRules] = useState<Record<Priority, SLARule>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SLA_RULES);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse SLA rules', e);
    }
    return INITIAL_SLA_RULES;
  });

  const [isRealtimeConnected, setIsRealtimeConnected] = useState<boolean>(true);
  const [lastSyncTimestamp, setLastSyncTimestamp] = useState<string>(new Date().toISOString());

  // Broadcast helper
  const broadcastSync = useCallback((actionType: string, payload?: any) => {
    setLastSyncTimestamp(new Date().toISOString());
    if (broadcastChannel) {
      broadcastChannel.postMessage({
        type: actionType,
        payload,
        timestamp: Date.now(),
      });
    }
  }, []);

  // Listen for cross-tab messages
  useEffect(() => {
    if (!broadcastChannel) return;

    const handleMessage = (event: MessageEvent) => {
      if (!event.data || !event.data.type) return;

      setLastSyncTimestamp(new Date().toISOString());

      // Reload state from localStorage
      try {
        const savedComplaints = localStorage.getItem(STORAGE_KEYS.COMPLAINTS);
        if (savedComplaints) setComplaints(JSON.parse(savedComplaints));

        const savedNotifs = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
        if (savedNotifs) setNotifications(JSON.parse(savedNotifs));

        const savedAudits = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
        if (savedAudits) setAuditLogs(JSON.parse(savedAudits));

        const savedIncidents = localStorage.getItem(STORAGE_KEYS.INCIDENTS);
        if (savedIncidents) setIncidents(JSON.parse(savedIncidents));

        const savedSlas = localStorage.getItem(STORAGE_KEYS.SLA_RULES);
        if (savedSlas) setSlaRules(JSON.parse(savedSlas));
      } catch (err) {
        console.error('Failed to reload state from broadcast event:', err);
      }
    };

    broadcastChannel.addEventListener('message', handleMessage);

    // Fallback: window storage event
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.COMPLAINTS && e.newValue) {
        setComplaints(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.NOTIFICATIONS && e.newValue) {
        setNotifications(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.AUDIT_LOGS && e.newValue) {
        setAuditLogs(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.INCIDENTS && e.newValue) {
        setIncidents(JSON.parse(e.newValue));
      }
    };

    window.addEventListener('storage', handleStorageEvent);

    return () => {
      broadcastChannel.removeEventListener('message', handleMessage);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, []);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
  }, [complaints]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(auditLogs));
  }, [auditLogs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.INCIDENTS, JSON.stringify(incidents));
  }, [incidents]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SLA_RULES, JSON.stringify(slaRules));
  }, [slaRules]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, activeRole);
    setCurrentUser(DEMO_USERS[activeRole] || null);
  }, [activeRole]);

  // Auth Functions
  const loginAs = (role: UserRole) => {
    setActiveRole(role);
    setCurrentUser(DEMO_USERS[role] || DEMO_USERS.student);
  };

  const logout = () => {
    setCurrentUser(null);
  };

  const switchRole = (role: UserRole) => {
    setActiveRole(role);
    setCurrentUser(DEMO_USERS[role] || DEMO_USERS.student);
  };

  // Helper to log audit event
  const logAudit = useCallback(
    (ticketId: string, action: string, previousValue?: string, newValue?: string, reason?: string) => {
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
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

      setAuditLogs((prev) => [entry, ...prev]);
    },
    [currentUser]
  );

  // SLA deadline calculation
  const calculateDeadline = (priority: Priority): string => {
    const hours = slaRules[priority]?.maxResolutionHours || (priority === 'Critical' ? 2 : priority === 'High' ? 8 : 24);
    const deadline = new Date(Date.now() + hours * 60 * 60 * 1000);
    return deadline.toISOString();
  };

  // 1. Submit Problem
  const submitComplaint = (data: {
    title: string;
    description: string;
    location: { campus?: string; building: string; floor: string; room: string; qrCodeScanned?: string };
    category: Category;
    subCategory?: string;
    department: Department;
    priority: Priority;
    severity: number;
    confidence: number;
    aiSummary: string;
    aiRecommendation: string;
    sentiment: Complaint['sentiment'];
    imageUrl?: string;
    images?: ComplaintImage[];
  }): Complaint => {
    // Generate next ticket ID: CF-2026-000001
    const currentYear = new Date().getFullYear();
    let maxCounter = 1048;

    for (const c of complaints) {
      const match = c.id.match(/CF-(?:2026-)?(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxCounter) maxCounter = num;
      }
    }

    const nextCounter = maxCounter + 1;
    const nextTicketId = `CF-${currentYear}-${String(nextCounter).padStart(6, '0')}`;
    const now = new Date().toISOString();

    const reporter = currentUser || DEMO_USERS.student;
    const slaDeadline = calculateDeadline(data.priority);
    const slaHours = slaRules[data.priority]?.maxResolutionHours || 24;

    const newComplaint: Complaint = {
      id: nextTicketId,
      title: data.title,
      description: data.description,
      location: {
        campus: data.location.campus || 'Main Campus',
        building: data.location.building,
        floor: data.location.floor,
        room: data.location.room,
        qrCodeScanned: data.location.qrCodeScanned,
      },
      category: data.category,
      subCategory: data.subCategory,
      department: data.department,
      priority: data.priority,
      severity: data.severity,
      status: 'Submitted',
      confidence: data.confidence,
      aiSummary: data.aiSummary,
      aiRecommendation: data.aiRecommendation,
      sentiment: data.sentiment,
      imageUrl: data.imageUrl,
      images: data.images || (data.imageUrl ? [{ id: `img-1`, url: data.imageUrl, capturedAt: now, label: 'Problem Overview' }] : []),
      reportedBy: {
        id: reporter.id,
        name: reporter.name,
        email: reporter.email,
        role: reporter.role,
        registerNumber: reporter.registerNumber,
        phone: reporter.phone,
      },
      assignedTo: {
        department: data.department,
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
      updatedAt: now,
      timeline: [
        {
          id: `t-${Date.now()}-1`,
          status: 'Submitted',
          title: 'Complaint Submitted',
          description: `Filed by ${reporter.name} (${reporter.role.toUpperCase()}) via CampusFix AI Portal`,
          timestamp: now,
          actorName: reporter.name,
          actorRole: reporter.role,
        },
        {
          id: `t-${Date.now()}-2`,
          status: 'AI Analyzed',
          title: 'AI Inspection Completed',
          description: `Classified as ${data.category} (${data.confidence}% confidence), Priority: ${data.priority}, Severity: ${data.severity}/10.`,
          timestamp: new Date(Date.now() + 1000).toISOString(),
          actorName: 'CampusFix Neural Engine',
          actorRole: 'System',
        },
        {
          id: `t-${Date.now()}-3`,
          status: 'Assigned',
          title: `Smart Dispatched to ${data.department}`,
          description: `Automated work order routed to ${data.department}. SLA target: ${slaHours}h.`,
          timestamp: new Date(Date.now() + 2000).toISOString(),
          actorName: 'Routing Engine',
          actorRole: 'System',
        },
      ],
    };

    // Transition state to Assigned after dispatch
    newComplaint.status = 'Assigned';

    setComplaints((prev) => [newComplaint, ...prev]);

    // Audit log
    logAudit(
      nextTicketId,
      'Complaint Submitted & AI Dispatched',
      undefined,
      `Submitted → Assigned (${data.department})`,
      `Reporter: ${reporter.name}, Priority: ${data.priority}`
    );

    // Notifications
    const newNotifications: NotificationItem[] = [
      {
        id: `notif-${Date.now()}-std`,
        userId: reporter.id,
        targetRole: reporter.role,
        complaintId: newComplaint.id,
        ticketId: newComplaint.id,
        title: `Ticket ${newComplaint.id} Registered`,
        message: `Your complaint "${data.title}" was analyzed and dispatched to ${data.department}.`,
        type: 'assignment',
        read: false,
        createdAt: now,
      },
      {
        id: `notif-${Date.now()}-stf`,
        userId: 'staff',
        targetRole: 'staff',
        complaintId: newComplaint.id,
        ticketId: newComplaint.id,
        title: `New Assignment: ${newComplaint.id} (${data.priority})`,
        message: `${data.title} at ${data.location.building}, ${data.location.room}.`,
        type: data.priority === 'Critical' ? 'urgent_alert' : 'assignment',
        read: false,
        createdAt: now,
      },
      {
        id: `notif-${Date.now()}-adm`,
        userId: 'admin',
        targetRole: 'admin',
        complaintId: newComplaint.id,
        ticketId: newComplaint.id,
        title: `Campus Issue Logged: ${newComplaint.id}`,
        message: `${data.category} in ${data.location.building}. Severity: ${data.severity}/10. Priority: ${data.priority}.`,
        type: data.priority === 'Critical' ? 'urgent_alert' : 'status_change',
        read: false,
        createdAt: now,
      },
    ];

    setNotifications((prev) => [...newNotifications, ...prev]);
    broadcastSync('COMPLAINT_SUBMITTED', { ticketId: newComplaint.id });

    return newComplaint;
  };

  // 2. Staff: Accept Work
  const acceptWork = (complaintId: string) => {
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'David Miller';

    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          status: 'Accepted',
          updatedAt: now,
          assignedTo: {
            ...c.assignedTo,
            department: c.department,
            staffName: actorName,
            staffId: currentUser?.id || 'staff',
          },
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: 'Accepted',
              title: 'Work Order Accepted',
              description: `Duty technician ${actorName} has accepted this ticket for on-site execution.`,
              timestamp: now,
              actorName,
              actorRole: 'Staff',
            },
          ],
        };
      })
    );

    logAudit(complaintId, 'Work Order Accepted', 'Assigned', 'Accepted', `Accepted by ${actorName}`);

    // Notify student
    const comp = complaints.find((c) => c.id === complaintId);
    if (comp) {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          userId: comp.reportedBy.id,
          targetRole: comp.reportedBy.role || 'student',
          complaintId,
          ticketId: complaintId,
          title: `Technician Assigned to ${complaintId}`,
          message: `${actorName} from ${comp.department} has accepted your complaint and is on the way.`,
          type: 'assignment',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);
    }

    broadcastSync('WORK_ACCEPTED', { complaintId, actorName });
  };

  // 3. Staff: Start Work (with optional Before Photo)
  const startWork = (complaintId: string, beforePhotoUrl?: string, note?: string) => {
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Staff Specialist';

    const beforePhoto: EvidencePhoto | undefined = beforePhotoUrl
      ? {
          id: `photo-before-${Date.now()}`,
          url: beforePhotoUrl,
          type: 'before',
          uploadedAt: now,
          uploadedBy: {
            id: currentUser?.id || 'staff',
            name: actorName,
            role: 'Maintenance Staff',
          },
          notes: note || 'Pre-repair inspection photo',
        }
      : undefined;

    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          status: 'In Progress',
          beforePhoto: beforePhoto || c.beforePhoto,
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: 'In Progress',
              title: 'Work Commenced (In Progress)',
              description: note || `Technician ${actorName} commenced physical repair on-site.`,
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

    // Student notification
    const comp = complaints.find((c) => c.id === complaintId);
    if (comp) {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          userId: comp.reportedBy.id,
          targetRole: comp.reportedBy.role || 'student',
          complaintId,
          ticketId: complaintId,
          title: `Repair in Progress: ${complaintId}`,
          message: `${comp.department} technician ${actorName} is actively working on your complaint.`,
          type: 'status_change',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);
    }

    broadcastSync('WORK_STARTED', { complaintId });
  };

  // 4. Staff: Mark Completed (Requires After Photo for evidence)
  const completeWork = (complaintId: string, afterPhotoUrl: string, summaryNote?: string) => {
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Staff Specialist';

    const afterPhoto: EvidencePhoto = {
      id: `photo-after-${Date.now()}`,
      url: afterPhotoUrl,
      type: 'after',
      uploadedAt: now,
      uploadedBy: {
        id: currentUser?.id || 'staff',
        name: actorName,
        role: 'Maintenance Staff',
      },
      notes: summaryNote || 'Post-repair verification photo showing resolved condition',
    };

    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          status: 'Work Completed',
          afterPhoto,
          updatedAt: now,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              status: 'Work Completed',
              title: 'Work Completed — Awaiting Student Verification',
              description: summaryNote || `Technician ${actorName} completed physical repair and uploaded post-work photo proof.`,
              timestamp: now,
              actorName,
              actorRole: 'Staff',
              photoUrl: afterPhotoUrl,
            },
          ],
        };
      })
    );

    logAudit(complaintId, 'Work Completed', 'In Progress', 'Work Completed', summaryNote || 'After-photo uploaded');

    // Notify student: Awaiting verification!
    const comp = complaints.find((c) => c.id === complaintId);
    if (comp) {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          userId: comp.reportedBy.id,
          targetRole: comp.reportedBy.role || 'student',
          complaintId,
          ticketId: complaintId,
          title: `Verification Needed: Has Ticket ${complaintId} been fixed?`,
          message: `${actorName} marked work completed. Please inspect and confirm whether the problem is fixed.`,
          type: 'verification_request',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);
    }

    broadcastSync('WORK_COMPLETED', { complaintId });
  };

  // 5. Student Verification: Confirm Fixed or Reopen
  const verifyStudentResolution = (
    complaintId: string,
    isFixed: boolean,
    feedback?: StudentFeedback,
    reopenData?: { reason: string; photoUrl?: string }
  ) => {
    const now = new Date().toISOString();
    const studentName = currentUser?.name || 'Student Reporter';

    if (isFixed) {
      // Confirmed fixed -> Resolved!
      setComplaints((prev) =>
        prev.map((c) => {
          if (c.id !== complaintId) return c;
          return {
            ...c,
            status: 'Resolved',
            studentConfirmed: true,
            feedback: feedback || { rating: 5, comment: 'Problem completely resolved.', submittedAt: now },
            resolvedAt: now,
            updatedAt: now,
            timeline: [
              ...c.timeline,
              {
                id: `t-${Date.now()}`,
                status: 'Resolved',
                title: 'Resolution Verified by Student',
                description: `${studentName} verified the issue is completely resolved. Satisfaction rating: ${feedback?.rating || 5}/5★.`,
                timestamp: now,
                actorName: studentName,
                actorRole: 'Student',
              },
            ],
          };
        })
      );

      logAudit(complaintId, 'Resolution Verified', 'Work Completed', 'Resolved', `Student rating: ${feedback?.rating || 5}★`);

      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          userId: 'staff',
          targetRole: 'staff',
          complaintId,
          ticketId: complaintId,
          title: `Ticket ${complaintId} Closed & Verified!`,
          message: `${studentName} verified repair and awarded a ${feedback?.rating || 5}★ rating.`,
          type: 'resolution',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);

      broadcastSync('STUDENT_VERIFIED', { complaintId, isFixed: true });
    } else {
      // Not fixed -> Reopen ticket!
      const reason = reopenData?.reason || 'Issue still persists despite repair notice.';

      setComplaints((prev) =>
        prev.map((c) => {
          if (c.id !== complaintId) return c;
          return {
            ...c,
            status: 'Reopened',
            studentConfirmed: false,
            reopenReason: reason,
            reopenPhotoUrl: reopenData?.photoUrl,
            updatedAt: now,
            timeline: [
              ...c.timeline,
              {
                id: `t-${Date.now()}`,
                status: 'Reopened',
                title: 'Complaint Reopened by Student',
                description: `Student verified that issue is still NOT fixed: "${reason}". Returned to department queue.`,
                timestamp: now,
                actorName: studentName,
                actorRole: 'Student',
                photoUrl: reopenData?.photoUrl,
              },
            ],
          };
        })
      );

      logAudit(complaintId, 'Complaint Reopened', 'Work Completed', 'Reopened', reason);

      // Alert staff & coordinator
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          userId: 'staff',
          targetRole: 'staff',
          complaintId,
          ticketId: complaintId,
          title: `⚠️ Ticket ${complaintId} REOPENED!`,
          message: `${studentName} reported the fault is NOT resolved: "${reason}". Immediate re-inspection required.`,
          type: 'reopened',
          read: false,
          createdAt: now,
        },
        ...prev,
      ]);

      broadcastSync('STUDENT_VERIFIED', { complaintId, isFixed: false, reason });
    }
  };

  const confirmStudentResolution = (complaintId: string) => {
    verifyStudentResolution(complaintId, true);
  };

  // 6. Generic Status Update
  const updateComplaintStatus = (complaintId: string, newStatus: Status, note?: string) => {
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Administrator';
    const actorRole = currentUser?.role || 'admin';

    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        const prevStatus = c.status;

        return {
          ...c,
          status: newStatus,
          updatedAt: now,
          resolvedAt: newStatus === 'Resolved' ? now : c.resolvedAt,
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
    broadcastSync('STATUS_UPDATED', { complaintId, newStatus });
  };

  // 7. Assign or Reassign Staff/Department
  const assignComplaint = (complaintId: string, department: Department, staffName?: string, staffId?: string) => {
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Administrator';
    const assignedStaff = staffName || (department === 'IT Support' ? 'Jonathan Cole' : 'David Miller');

    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          department,
          status: 'Assigned',
          assignedTo: {
            department,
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
              description: `Assigned to ${assignedStaff} (${department}) by ${actorName}.`,
              timestamp: now,
              actorName,
              actorRole: 'Coordinator/Admin',
            },
          ],
        };
      })
    );

    logAudit(complaintId, 'Department / Staff Assignment', undefined, `${department} (${assignedStaff})`, `Assigned by ${actorName}`);

    // Notification
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        userId: 'student',
        targetRole: 'student',
        complaintId,
        ticketId: complaintId,
        title: `Ticket ${complaintId} Assigned`,
        message: `Your complaint was assigned to ${assignedStaff} in ${department}.`,
        type: 'assignment',
        read: false,
        createdAt: now,
      },
      ...prev,
    ]);

    broadcastSync('ASSIGNMENT_CHANGED', { complaintId, department, assignedStaff });
  };

  // 8. Override Priority with Mandatory Reason
  const overridePriority = (complaintId: string, newPriority: Priority, reason: string) => {
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Department Coordinator';
    const newDeadline = calculateDeadline(newPriority);

    setComplaints((prev) =>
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
    broadcastSync('PRIORITY_OVERRIDDEN', { complaintId, newPriority });
  };

  // 9. Add Staff Note
  const addStaffNote = (complaintId: string, noteText: string, isInternal = false) => {
    if (!noteText.trim()) return;
    const now = new Date().toISOString();
    const actorName = currentUser?.name || 'Staff Member';
    const actorRole = currentUser?.role === 'admin' ? 'Administrator' : currentUser?.role === 'coordinator' ? 'Coordinator' : 'Staff';

    setComplaints((prev) =>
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

    broadcastSync('NOTE_ADDED', { complaintId });
  };

  // 10. Merge to Existing Complaint
  const mergeToExistingComplaint = (existingTicketId: string, studentId: string, studentName: string) => {
    const now = new Date().toISOString();

    setComplaints((prev) =>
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
              description: `Student ${studentName} reported identical symptoms at this location. Total affected students: ${currentCount + 1}.`,
              timestamp: now,
              actorName: studentName,
              actorRole: 'Student',
            },
          ],
        };
      })
    );

    logAudit(existingTicketId, 'Duplicate Linked', undefined, `Affected: +1`, `Reported by ${studentName}`);

    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        userId: studentId,
        targetRole: 'student',
        complaintId: existingTicketId,
        ticketId: existingTicketId,
        title: `Linked to Existing Issue #${existingTicketId}`,
        message: `You are now subscribed to status updates for #${existingTicketId}. You will be notified when work completes.`,
        type: 'duplicate_merged',
        read: false,
        createdAt: now,
      },
      ...prev,
    ]);

    broadcastSync('DUPLICATE_MERGED', { existingTicketId });
  };

  // 11. Declare Campus-Wide Incident
  const declareIncident = (data: {
    title: string;
    block: string;
    category: Category;
    severity: 'Critical' | 'High' | 'Medium';
    relatedTicketIds: string[];
    noticeMessage: string;
  }): CampusIncident => {
    const now = new Date().toISOString();
    const incId = `INC-2026-${String(incidents.length + 1).padStart(3, '0')}`;
    const actorName = currentUser?.name || 'Dr. Sarah Vance';

    // Calculate total affected students across linked tickets
    let totalAffected = 0;
    complaints.forEach((c) => {
      if (data.relatedTicketIds.includes(c.id)) {
        totalAffected += c.affectedStudentsCount || 1;
      }
    });

    const newIncident: CampusIncident = {
      id: incId,
      title: data.title,
      block: data.block,
      category: data.category,
      severity: data.severity,
      status: 'Active',
      affectedCount: Math.max(totalAffected, 25),
      relatedTicketIds: data.relatedTicketIds,
      declaredBy: actorName,
      declaredAt: now,
      noticeMessage: data.noticeMessage,
    };

    setIncidents((prev) => [newIncident, ...prev]);

    // Update parentIncidentId on complaints
    setComplaints((prev) =>
      prev.map((c) => {
        if (data.relatedTicketIds.includes(c.id)) {
          return {
            ...c,
            parentIncidentId: incId,
            priority: data.severity === 'Critical' ? 'Critical' : 'High',
            updatedAt: now,
          };
        }
        return c;
      })
    );

    logAudit(incId, 'Campus Incident Declared', undefined, data.title, `Block: ${data.block}, Declared by ${actorName}`);

    // Broadcast urgent notification to all students and staff
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}-inc`,
        userId: 'all',
        targetRole: 'all',
        title: `🚨 CAMPUS INCIDENT: ${data.title}`,
        message: `${data.block}: ${data.noticeMessage}`,
        type: 'incident_alert',
        read: false,
        createdAt: now,
      },
      ...prev,
    ]);

    broadcastSync('INCIDENT_DECLARED', { incId });
    return newIncident;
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

    logAudit('SLA_CONFIG', 'SLA Rule Updated', undefined, `${priority}: ${maxHours}h max`, `Updated by ${currentUser?.name}`);
    broadcastSync('SLA_UPDATED', { priority, maxHours });
  };

  // Notifications
  const markNotificationAsRead = (notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // Reset Demo Data
  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEYS.COMPLAINTS);
    localStorage.removeItem(STORAGE_KEYS.NOTIFICATIONS);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_ROLE);
    localStorage.removeItem(STORAGE_KEYS.AUDIT_LOGS);
    localStorage.removeItem(STORAGE_KEYS.INCIDENTS);
    localStorage.removeItem(STORAGE_KEYS.SLA_RULES);

    setComplaints(INITIAL_COMPLAINTS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setIncidents(INITIAL_INCIDENTS);
    setSlaRules(INITIAL_SLA_RULES);
    setActiveRole('student');
    setCurrentUser(DEMO_USERS.student);

    broadcastSync('RESET_DATA');
  };

  const getComplaintById = (id: string) => {
    return complaints.find((c) => c.id.toLowerCase() === id.toLowerCase());
  };

  const unreadNotificationCount = useMemo(() => {
    return notifications.filter(
      (n) => !n.read && (n.targetRole === 'all' || n.targetRole === activeRole || !n.targetRole)
    ).length;
  }, [notifications, activeRole]);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        activeRole,
        complaints,
        notifications,
        auditLogs,
        incidents,
        slaRules,
        unreadNotificationCount,
        isRealtimeConnected,
        lastSyncTimestamp,
        loginAs,
        logout,
        switchRole,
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
