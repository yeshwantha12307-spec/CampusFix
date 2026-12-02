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

export type AcademicDepartment = 'IT';

export type ServiceTeamName =
  | 'Plumbing'
  | 'Plumbing Team'
  | 'Electrical'
  | 'Electrical Maintenance'
  | 'Power & Electrical'
  | 'HVAC / AC'
  | 'HVAC Team'
  | 'Network'
  | 'Network Support'
  | 'Wi-Fi Operations'
  | 'Housekeeping'
  | 'Sanitation Squad'
  | 'Security'
  | 'Campus Security'
  | 'CCTV Support'
  | 'Civil Works'
  | 'Civil Maintenance'
  | 'Carpentry & Furniture'
  | 'Lab Support'
  | 'Lab Technical Support'
  | 'Safety Team';

export type Department = 
  | 'IT'
  | 'Information Technology'
  | string;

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

export interface Tenant {
  id: string; // e.g. 'mam-cet-demo'
  name: string; // 'M.A.M. College of Engineering and Technology'
  shortName: string; // 'M.A.M. CET'
  code: string; // 'MAM'
  status: 'active' | 'suspended' | 'trial';
  environment: 'Live Demo' | 'Production' | 'Staging';
  isDemoWorkspace?: boolean;
  domain: string; // 'mamcet.org.in'
  city: string; // 'Siruganur, Tiruchirappalli'
  state: string; // 'Tamil Nadu'
  adminName: string;
  adminEmail: string;
  phone?: string;
  logoUrl?: string;
  createdAt: string;
  themeColor?: string;
  description?: string;
  buildingsCount?: number;
  departmentsCount?: number;
  activeUsersCount?: number;
}

export interface CampusLocationConfig {
  id: string;
  tenantId: string;
  building: string;
  floor: string;
  room: string;
  type: 'Classroom' | 'Lab' | 'Office' | 'Hostel' | 'Common Area' | 'Washroom' | 'Cafeteria';
  qrCode: string;
  description?: string;
}

export interface TenantDepartmentConfig {
  id: string;
  tenantId: string;
  name: Department;
  head: string;
  email: string;
  phone?: string;
  staffCount: number;
}

export type StudentYear = '2nd Year' | '3rd Year' | 'Final Year';

export type ITStaffName =
  | 'Analraj Sir'
  | 'Mathumitha Mam'
  | 'Lillypet Mam'
  | 'Revathy Mam'
  | 'Priyanka Mam';

export type ITStaffRole =
  | 'Network issues in the IT Department'
  | 'IT Department HOD'
  | '2nd Year Class Coordinator'
  | '3rd Year Class Coordinator'
  | 'Final Year Class Coordinator'
  | 'Placement coordination'
  | 'Coordination of participation in activities/events outside the college'
  | string;

export interface User {
  id: string;
  tenantId?: string;
  name: string;
  email: string;
  role: UserRole;
  department?: Department;
  registerNumber?: string;
  employeeId?: string;
  designation?: string;
  year?: StudentYear | string;
  section?: string;
  phone?: string;
  residenceType?: 'Hostel' | 'Day Scholar';
  hostelRoom?: string;
  avatar?: string;
  permissions?: Permission[];
  itStaffName?: ITStaffName;
  itStaffRole?: ITStaffRole;
  responsibilities?: string[];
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

export interface DepartmentHandoff {
  id: string;
  complaint_id: string;
  from_department_id?: string;
  from_department?: string;
  to_department_id?: string;
  to_department?: string;
  fromDepartment: string;
  toDepartment: string;
  to_team?: string;
  toTeam?: string;
  reason: string;
  changed_by?: string;
  changedByName?: string;
  changedByRole?: string;
  initiated_by?: string;
  initiatedBy?: string;
  status?: string;
  routed_at?: string;
  created_at: string;
  timestamp: string;
}

export interface ComplaintCollaborator {
  complaint_id: string;
  department_id: string;
  departmentName: string;
  teamName?: string;
  role: 'Primary' | 'Secondary' | 'Support';
  status: 'Active' | 'Completed' | 'Pending';
  assignedAt: string;
}

export interface RoutingRule {
  id: string;
  tenant_id?: string;
  tenantId?: string;
  category: Category;
  subCategory?: string;
  issue_category_id?: string;
  issue_subcategory_id?: string;
  responsible_department_id: string;
  responsible_team_id: string;
  responsibleDepartment: string;
  responsibleTeam: string;
  priority: Priority;
  sla_hours: number;
  slaHours: number;
  is_active: boolean;
  isActive: boolean;
  keywords?: string[];
  description?: string;
  locationOverride?: {
    buildingKeyword?: string;
    department: string;
    team?: string;
  };
}

export interface ReassignmentRequest {
  id: string;
  complaintId: string;
  ticketId?: string;
  ticketNumber?: string;
  requestedBy:
    | {
        id: string;
        name: string;
        role: string;
        department: string;
      }
    | string;
  fromDepartment: string;
  toDepartment: string;
  toTeam: string;
  toTeamId?: string;
  toStaffId?: string;
  toStaffName?: string;
  reason: string;
  status: 'Pending' | 'Pending Approval' | 'Approved' | 'Rejected';
  requestedAt: string;
  reviewedBy?: string;
  approvedBy?: string;
  reviewedAt?: string;
  approvedAt?: string;
  reviewNotes?: string;
  notes?: string;
}

export interface AIAnalysisResult {
  category: Category;
  subCategory?: string;
  department: Department;
  
  // Cross-Department & Responsibility Routing Extensions
  reportedDepartment?: string;
  responsibleDepartment?: string;
  responsibleTeam?: string;
  responsibleStaffName?: string;
  responsibleStaffRole?: string;
  assignedTime?: string;
  reporterYear?: string;
  isCrossDepartment?: boolean;
  routingReasoning?: string;
  routingRuleMatched?: string;
  requiresAdminReview?: boolean;
  collaboratingDepartments?: { department: string; team?: string; role: string }[];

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
  id: string; // Format: CF-MAM-2026-000001 or CF-MAMCET-2026-000021
  ticket_id?: string;
  ticketNumber?: string;
  tenant_id?: string;
  tenantId: string; // Multi-tenant isolation key e.g. 'mam-cet-demo'
  isLiveDemo?: boolean; // Distinguishes real-time demonstration submissions from sample historical data
  title: string;
  description: string;
  issueDescription?: string;
  location: ComplaintLocation;
  category: Category;
  subCategory?: string;
  department: Department; // Mapped to responsibleDepartment for backwards compatibility

  // Cross-Department Intelligence (Reported Department != Responsible Department)
  reporter_id?: string;
  reporter_department_id?: string;
  reported_department_id?: string;
  reportedDepartment: string; // e.g. 'IT'
  reported_department?: string; // Database field alias
  reporterRole?: string; // 'student' | 'faculty' | 'staff'
  reporterYear?: StudentYear | string; // '2nd Year' | '3rd Year' | 'Final Year'
  location_id?: string;
  issue_category_id?: string;
  issue_subcategory_id?: string;
  issueCategory?: string; // e.g. 'Network / IT Infrastructure', '3rd Year Coordination'
  responsible_department_id?: string;
  responsibleDepartment: string; // e.g. 'IT Infrastructure', 'Information Technology'
  responsible_team_id?: string;
  responsibleTeam: string; // e.g. 'Network Support', 'IT Support'
  responsibleStaffName?: ITStaffName | string; // e.g. 'Analraj Sir', 'Revathy Mam'
  responsibleStaffRole?: ITStaffRole | string; // e.g. 'Network / IT Infrastructure'
  responsible_staff?: string;
  responsible_role?: string;
  assignedTime?: string; // ISO date string
  resolutionDetails?: string;
  resolutionProof?: string; // Image URL of resolution proof
  verificationStatus?: 'Unverified' | 'Pending Verification' | 'Verified' | 'Reopened';
  isEscalatedToHod?: boolean;
  escalationReason?: string;
  isCrossDepartment: boolean;
  aiConfidence?: number;
  aiReasoningSummary?: string;
  requiresAdminReview?: boolean;

  // Collaboration and Handoffs
  collaboratingDepartments?: ComplaintCollaborator[];
  handoffs?: DepartmentHandoff[];
  reassignmentRequestId?: string;

  priority: Priority;
  severity: number;
  status: Status;
  confidence: number;
  aiSummary: string;
  aiRecommendation: string;
  sentiment: 'Frustrated' | 'Urgent' | 'Neutral' | 'Concerning';
  
  // Lifecycle Timestamps
  created_at?: string;
  createdAt: string;
  updated_at?: string;
  updatedAt: string;
  routed_at?: string;
  routedAt?: string;
  accepted_at?: string;
  acceptedAt?: string;
  started_at?: string;
  startedAt?: string;
  completed_at?: string;
  completedAt?: string;
  resolved_at?: string;
  resolvedAt?: string;
  verified_at?: string;
  verifiedAt?: string;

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
    department?: string;
    year?: string;
  };

  assigned_staff_id?: string;
  assignedTo?: {
    staffId?: string;
    staffName?: string;
    department: Department;
    team?: string;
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

  timeline: TimelineEvent[];
  staffNotes?: StaffNote[];
}

export interface AuditLogEntry {
  id: string;
  tenantId?: string;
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
  tenantId?: string;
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
  tenantId?: string;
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

// ==========================================
// E-Waste & Electronics Lifecycle Types
// ==========================================
export type EWasteCategory =
  | 'Computers & Servers'
  | 'Displays & Monitors'
  | 'Networking Hardware'
  | 'Batteries & UPS'
  | 'Lab Instruments'
  | 'Printers & Peripherals';

export type ObsolescenceRisk = 'Low' | 'Moderate' | 'High' | 'Immediate EOL';

export type EWasteActionRecommendation =
  | 'Operational'
  | 'Schedule Refurbishment'
  | 'Component Harvest'
  | 'Certified E-Waste Disposal';

export interface EWasteAsset {
  id: string;
  name: string;
  department: string;
  labLocation: string;
  category: EWasteCategory;
  purchaseDate: string;
  quantity: number;
  initialCost: number;
  lifespanExpectedYears: number;
  dailyUsageHours: number;
  repairCount: number;
  currentHealthScore: number;
  predictedRulMonths: number;
  predictedEolDate: string;
  recommendedAction: EWasteActionRecommendation;
  weightKgPerUnit: number;
  hazardousMaterials: string[];
  recoverableMaterials: {
    goldGrams: number;
    copperKg: number;
    aluminumKg: number;
    plasticsKg: number;
  };
}

export interface EWasteForecastPoint {
  period: string;
  isHistorical: boolean;
  actualVolumeKg?: number;
  predictedVolumeKg: number;
  lowerBoundKg: number;
  upperBoundKg: number;
  topDepartment: string;
  primaryCategory: string;
  co2SavingsKg: number;
}

export interface EWasteRecyclingBatch {
  id: string;
  batchNumber: string;
  department: string;
  scheduledDate: string;
  status: 'Scheduled' | 'Collected' | 'In Transit' | 'Processed & Certified';
  totalWeightKg: number;
  itemCount: number;
  certifiedRecycler: string;
  hazardousNeutralizedKg: number;
  materialsRecoveredSummary: string;
  co2OffsetKg: number;
}

export interface EWasteSimulationInput {
  deviceType: EWasteCategory;
  quantity: number;
  ageYears: number;
  dailyUsageHours: number;
  repairHistoryCount: number;
  department: string;
}

export interface EWasteSimulationResult {
  predictedRulMonths: number;
  obsolescenceRisk: ObsolescenceRisk;
  totalPredictedEwasteKg: number;
  estimatedRecoverableValueINR: number;
  carbonFootprintAvoidedKg: number;
  hazardousMaterialsCount: number;
  hazardousMaterials: string[];
  suggestedAction: EWasteActionRecommendation;
  weibullReliabilityScore: number;
  confidenceScore: number;
  recommendedRecycler: string;
}
