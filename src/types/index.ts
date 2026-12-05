// ==============================================================================
// CAMPUSFIX AI — CORE TYPES & DATA MODELS
// M.A.M. College of Engineering & Technology (MAMCET) - IT Department
// ==============================================================================

export type UserRole = 'STUDENT' | 'FACULTY' | 'ADMIN';

export type LegacyUserRole =
  | UserRole
  | 'IT_ADMIN'
  | 'RESPONSIBLE_STAFF'
  | 'TECHNICIAN'
  | 'SUPER_ADMIN'
  | 'HOD'
  | 'COORDINATOR'
  | 'STAFF';

export type LocationType =
  | 'LAB'
  | 'CLASSROOM'
  | 'RESTROOM'
  | 'HANDWASH'
  | 'STAIRCASE_COMMON'
  | 'OFFICE'
  | 'SERVER_ROOM';

export type SeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type TicketStatus =
  | 'SUBMITTED'
  | 'IN_PROGRESS'
  | 'AWAITING_CONFIRMATION'
  | 'CONFIRMED'
  | 'REOPENED'
  // Legacy aliases retained for seamless compatibility with older rows/logs
  | 'REPORTED'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'RESOLVED_BY_STAFF'
  | 'CLOSED';

export type ResolutionStatus =
  | 'UNRESOLVED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'RESOLVED_PENDING_CONFIRMATION'
  | 'CONFIRMED_RESOLVED';

export type ReporterConfirmation =
  | 'NOT_APPLICABLE'
  | 'PENDING'
  | 'CONFIRMED'
  | 'REOPENED'
  | 'REJECTED';

export interface User {
  id: string;
  email: string; // Must end in @mamcet.com
  fullName: string;
  role: UserRole;
  departmentId?: string;
  departmentName?: string;
  responsibleTeamId?: string;
  isEmailVerified: boolean;
  avatarUrl?: string;
  createdAt: string;
}

export interface College {
  id: string;
  name: string;
  shortCode: string;
  tagline: string;
  logoUrl: string;
}

export interface Department {
  id: string;
  collegeId: string;
  name: string;
  shortCode: string;
  description: string;
}

export interface Building {
  id: string;
  collegeId: string;
  name: string;
  code: string;
  description?: string;
}

export interface Floor {
  id: string;
  buildingId: string;
  name: string;
  floorNumber: number; // 0 for Ground Floor, 1 for First Floor
}

export interface LocationItem {
  id: string;
  floorId: string;
  floorName: string;
  floorNumber: number;
  buildingName: string;
  departmentId?: string;
  name: string;
  locationType: LocationType;
  roomNumber?: string;
  isActive: boolean;
}

export interface ProblemCategory {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  locationTypes: LocationType[]; // Database-driven location mapping
}

export interface ProblemType {
  id: string;
  categoryId: string;
  name: string;
  defaultSeverity: SeverityLevel;
  estimatedResolutionHours: number;
}

export interface ResponsibleTeam {
  id: string;
  name: string;
  code: string;
  contactEmail: string;
  leadName?: string;
  description: string;
  isActive?: boolean;
}

export interface RoutingRule {
  id: string;
  name: string;
  locationType?: LocationType;
  categoryId?: string;
  categoryName?: string;
  categorySlug?: string;
  severity?: SeverityLevel;
  responsibleTeamId: string;
  teamName?: string;
  teamCode?: string;
  priority: number;
  isActive: boolean;
}

export interface AIAnalysisResult {
  detectedCategory: string;
  suggestedSeverity: SeverityLevel;
  confidenceScore: number;
  reasoning: string;
  recommendedTeamId: string;
  recommendedTeamName?: string;
  potentialDuplicates?: string[]; // ticket IDs
  keywords: string[];
}

export type AssetType =
  | 'COMPUTER'
  | 'PROJECTOR'
  | 'PRINTER'
  | 'SERVER'
  | 'NETWORK_SWITCH'
  | 'ROUTER'
  | 'UPS'
  | 'AIR_CONDITIONER'
  | 'ELECTRICAL_EQUIPMENT'
  | 'PLUMBING_FIXTURE'
  | 'FURNITURE'
  | 'OTHER';

export interface CampusAsset {
  id: string;
  locationId: string;
  locationName?: string;
  floorName?: string;
  buildingName?: string;
  name: string; // e.g. "Computer 01", "Computer 07", "Overhead Projector"
  assetCode?: string; // Configurable asset ID, e.g. "IT-LAB1-PC-007"
  assetType: AssetType;
  status: 'OPERATIONAL' | 'NEEDS_MAINTENANCE' | 'OUT_OF_SERVICE' | 'RETIRED';
  notes?: string;
  createdAt: string;
}

export interface ProblemTicket {
  id: string;
  ticketId: string; // CF-2026-000001
  reporterId: string;
  reporterName: string;
  reporterEmail: string;
  reporterRole: UserRole;
  
  // Location
  locationId: string;
  locationName: string;
  locationType: LocationType;
  floorName: string;
  buildingName: string;

  // Affected Asset (Optional - e.g. Computer 07 in Lab 1)
  assetId?: string;
  assetName?: string;
  assetCode?: string;
  assetType?: AssetType;
  
  // Issue specification
  categoryId: string;
  categoryName: string;
  problemTypeId?: string;
  problemTypeName?: string;
  title: string;
  description: string;
  photoUrl?: string;
  
  // Intelligence & Routing
  severity: SeverityLevel;
  aiSuggestedSeverity?: SeverityLevel;
  aiConfidence?: number;
  aiAnalysisNotes?: string;
  adminOverrideSeverity?: SeverityLevel;
  
  responsibleTeamId: string;
  responsibleTeamName: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  
  // Dual-Status Model
  status: TicketStatus;
  resolutionStatus: ResolutionStatus;
  reporterConfirmation: ReporterConfirmation;
  
  // Resolution details
  resolutionNotes?: string;
  resolutionProofUrl?: string;
  resolvedAt?: string;
  resolvedByStaffName?: string;
  
  // Confirmation details
  confirmationFeedback?: string;
  confirmedAt?: string;
  reopenedCount: number;
  
  createdAt: string;
  updatedAt: string;
}

export interface StatusHistoryItem {
  id: string;
  problemId: string;
  ticketId: string;
  previousStatus: TicketStatus | null;
  newStatus: TicketStatus;
  changedByUserId: string;
  changedByName: string;
  changedByRole: UserRole;
  note?: string;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  problemId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  comment: string;
  isInternalOnly: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  userId?: string;
  userEmail: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  problemId?: string;
  ticketId?: string;
  title: string;
  message: string;
  isRead: boolean;
  type: 'STATUS_CHANGE' | 'ASSIGNMENT' | 'CONFIRMATION_REQUIRED' | 'CONFIRMED' | 'REOPENED';
  createdAt: string;
}

export interface AnalyticsMetrics {
  totalReports: number;
  activeReports: number;
  pendingReview: number;
  inProgress: number;
  awaitingConfirmation: number;
  successfullyClosed: number;
  criticalIssues: number;
  overdueCount: number;
  reopenedCount: number;
  reporterConfirmationRate: number; // percentage
  avgResolutionHours: number;
  byLocation: { name: string; count: number }[];
  byCategory: { name: string; count: number }[];
  bySeverity: { severity: SeverityLevel; count: number }[];
  byStatus: { status: TicketStatus; count: number }[];
}
