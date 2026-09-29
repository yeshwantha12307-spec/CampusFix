export type Category = 
  | 'Network'
  | 'Electrical'
  | 'Plumbing'
  | 'Sanitation'
  | 'Transport'
  | 'Hostel'
  | 'Laboratory'
  | 'Security'
  | 'Infrastructure'
  | 'Furniture'
  | 'Civil Works'
  | 'Other';

export type Department = 
  | 'IT Support'
  | 'Electrical Maintenance'
  | 'Plumbing & Water Works'
  | 'Sanitation & Housekeeping'
  | 'Transport Department'
  | 'Hostel Administration'
  | 'Laboratory & Technical Support'
  | 'Campus Security'
  | 'Estate & Civil Works'
  | 'General Administration';

export type Priority = 'Critical' | 'High' | 'Medium' | 'Low';

export type Status = 
  | 'Submitted'
  | 'AI Analyzed'
  | 'Assigned'
  | 'Accepted'
  | 'In Progress'
  | 'Work Completed'
  | 'Student Verification'
  | 'Resolved'
  | 'Rejected'
  | 'Escalated'
  | 'Reopened'
  | 'Open';

export type UserRole = 
  | 'student'
  | 'faculty'
  | 'staff'
  | 'coordinator'
  | 'admin'
  | 'superadmin';

export type Permission = 
  | 'report_problem'
  | 'view_own_complaints'
  | 'view_department_complaints'
  | 'view_all_complaints'
  | 'accept_work'
  | 'start_work'
  | 'upload_evidence'
  | 'mark_work_completed'
  | 'verify_resolution'
  | 'reopen_complaint'
  | 'assign_staff'
  | 'override_priority'
  | 'escalate_complaint'
  | 'manage_departments'
  | 'manage_locations'
  | 'manage_sla'
  | 'declare_incident'
  | 'view_audit_logs'
  | 'system_settings';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department?: Department;
  registerNumber?: string;
  employeeId?: string;
  designation?: string;
  year?: string;
  section?: string;
  phone?: string;
  residenceType?: 'Hostel' | 'Day Scholar';
  hostelRoom?: string;
  avatar?: string;
  permissions?: Permission[];
}

export interface ComplaintLocation {
  campus?: string;
  building: string;
  floor: string;
  room: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  qrCodeScanned?: string;
}

export interface ComplaintImage {
  id: string;
  url: string;
  label?: string; // e.g. "Problem overview", "Wiring detail", "Room plaque"
  capturedAt: string;
  isLiveCapture?: boolean;
}

export interface EvidencePhoto {
  id: string;
  url: string;
  type: 'before' | 'after';
  uploadedAt: string;
  uploadedBy: {
    id: string;
    name: string;
    role: string;
  };
  notes?: string;
}

export interface TimelineEvent {
  id: string;
  status: Status;
  title: string;
  description: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  photoUrl?: string;
}

export interface StaffNote {
  id: string;
  authorId?: string;
  authorName: string;
  authorRole: string;
  text: string;
  createdAt: string;
  isInternal?: boolean;
}

export interface AIAnalysisResult {
  category: Category;
  subCategory?: string;
  department: Department;
  priority: Priority;
  severity: number; // 1 to 10
  confidence: number; // e.g. 96
  sentiment: 'Frustrated' | 'Urgent' | 'Neutral' | 'Concerning';
  summary: string;
  recommendation: string;
  extractedKeywords: string[];
  suggestedSlaHours: number;
  hasVisualEvidence?: boolean;
  visualEvidenceSummary?: string;
  detectedProblem?: string;
  possibleDuplicateId?: string;
  duplicateScore?: number;
}

export interface SLARecord {
  deadline: string; // ISO string
  totalHours: number;
  isBreached: boolean;
  breachedAt?: string;
  escalatedLevel?: 'none' | 'coordinator' | 'admin';
}

export interface StudentFeedback {
  rating: number; // 1 - 5
  comment?: string;
  submittedAt: string;
}

export interface Complaint {
  id: string; // Format: CF-2026-000001
  title: string;
  description: string;
  location: ComplaintLocation;
  category: Category;
  subCategory?: string;
  department: Department;
  priority: Priority;
  severity: number;
  status: Status;
  confidence: number;
  aiSummary: string;
  aiRecommendation: string;
  sentiment: 'Frustrated' | 'Urgent' | 'Neutral' | 'Concerning';
  
  // Images
  imageUrl?: string; // primary image backwards compatibility
  images?: ComplaintImage[];
  beforePhoto?: EvidencePhoto;
  afterPhoto?: EvidencePhoto;

  reportedBy: {
    id: string;
    name: string;
    email: string;
    role?: UserRole;
    registerNumber?: string;
    phone?: string;
  };

  assignedTo?: {
    staffId?: string;
    staffName?: string;
    department: Department;
    assignedAt?: string;
    assignedBy?: string;
  };

  // SLA & Escalation
  sla?: SLARecord;
  priorityOverride?: {
    previousPriority: Priority;
    newPriority: Priority;
    reason: string;
    updatedBy: string;
    updatedAt: string;
  };

  // Community & Duplicates
  affectedStudentsCount?: number; // starts at 1, increases if duplicates merged
  subscriberStudentIds?: string[];
  parentIncidentId?: string;

  // Verification & Feedback
  studentConfirmed?: boolean;
  reopenReason?: string;
  reopenPhotoUrl?: string;
  feedback?: StudentFeedback;

  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  
  timeline: TimelineEvent[];
  staffNotes?: StaffNote[];
}

export interface AuditLogEntry {
  id: string;
  ticketId?: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
}

export interface CampusIncident {
  id: string; // e.g. INC-2026-001
  title: string;
  block: string;
  category: Category;
  severity: 'Critical' | 'High' | 'Medium';
  status: 'Investigating' | 'Active' | 'Resolved';
  affectedCount: number;
  relatedTicketIds: string[];
  declaredBy: string;
  declaredAt: string;
  resolvedAt?: string;
  noticeMessage: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  targetRole?: UserRole | 'all';
  complaintId?: string;
  ticketId?: string;
  title: string;
  message: string;
  type: 
    | 'assignment' 
    | 'status_change' 
    | 'urgent_alert' 
    | 'resolution' 
    | 'verification_request' 
    | 'reopened'
    | 'duplicate_merged'
    | 'incident_alert';
  read: boolean;
  createdAt: string;
}

export interface SLARule {
  priority: Priority;
  maxResolutionHours: number;
  warnThresholdHours: number;
  autoEscalate: boolean;
}

export interface HotspotArea {
  building: string;
  floor: string;
  issueCount: number;
  topCategory: Category;
  severityScore: number;
  aiInsight: string;
}
