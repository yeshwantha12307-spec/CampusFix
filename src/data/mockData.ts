import {
  AuditLogEntry,
  CampusIncident,
  CampusLocationConfig,
  Complaint,
  Department,
  HotspotArea,
  NotificationItem,
  Priority,
  ReassignmentRequest,
  RoutingRule,
  SLARule,
  Tenant,
  User,
} from '../types';
import { DEFAULT_MAMCET_ROUTING_RULES } from '../services/routing/routingEngine';

export const INITIAL_ROUTING_RULES: RoutingRule[] = DEFAULT_MAMCET_ROUTING_RULES;

export const INITIAL_REASSIGNMENT_REQUESTS: ReassignmentRequest[] = [];

/**
 * ONLY COLLEGE: M.A.M. College of Engineering and Technology
 * ONLY DEPARTMENT: Information Technology (IT)
 */
export const MAMCET_TENANT: Tenant = {
  id: 'mam-cet-demo',
  name: 'M.A.M. College of Engineering and Technology',
  shortName: 'MAMCET',
  code: 'MAM',
  status: 'active',
  environment: 'Production',
  isDemoWorkspace: false,
  domain: 'Not configured',
  city: 'Not configured',
  state: 'Not configured',
  adminName: 'Mathumitha Mam',
  adminEmail: 'Not configured',
  phone: 'Not configured',
  description: 'Not configured',
  themeColor: '#1d4ed8',
  buildingsCount: 1,
  departmentsCount: 1,
  activeUsersCount: 5,
  createdAt: '2024-01-15T00:00:00Z',
};

export const SYSTEM_TENANTS: Tenant[] = [MAMCET_TENANT];

export const DEFAULT_TENANT_ID = 'mam-cet-demo';

/**
 * ONLY PROVIDED STAFF DATA:
 * - Analraj Sir (Responsibility: Network issues in the IT Department)
 * - Mathumitha Mam (Designation: IT Department HOD)
 * - Lillypet Mam (Responsibility: 2nd Year Class Coordinator)
 * - Revathy Mam (Responsibility: 3rd Year Class Coordinator)
 * - Priyanka Mam (Responsibility: Final Year Class Coordinator, Placement coordination, Coordination of participation in activities/events outside the college)
 * 
 * Strict rule:
 * No fake students, no fake emails, no fake phone numbers, no fake employee IDs.
 * Designation is ONLY assigned to Mathumitha Mam ("IT Department HOD"). All others: "Not configured".
 */
export const DEMO_USERS: Record<string, User> = {
  student: {
    id: 'user-student',
    tenantId: 'mam-cet-demo',
    name: 'Student',
    email: 'Not configured',
    role: 'student',
    registerNumber: 'Not configured',
    department: 'IT',
    phone: 'Not configured',
    permissions: ['report_problem', 'view_own_complaints', 'upload_evidence', 'verify_resolution', 'reopen_complaint'],
  },

  // 1. Analraj Sir
  analraj: {
    id: 'analraj',
    tenantId: 'mam-cet-demo',
    name: 'Analraj Sir',
    email: 'Not configured',
    role: 'staff',
    employeeId: 'Not configured',
    designation: 'Not configured',
    department: 'IT',
    itStaffName: 'Analraj Sir',
    itStaffRole: 'Network / IT Infrastructure',
    phone: 'Not configured',
    responsibilities: ['Network issues in the IT Department'],
    permissions: ['accept_work', 'start_work', 'upload_evidence', 'mark_work_completed', 'view_department_complaints'],
  },
  staff: {
    id: 'analraj',
    tenantId: 'mam-cet-demo',
    name: 'Analraj Sir',
    email: 'Not configured',
    role: 'staff',
    employeeId: 'Not configured',
    designation: 'Not configured',
    department: 'IT',
    itStaffName: 'Analraj Sir',
    itStaffRole: 'Network / IT Infrastructure',
    phone: 'Not configured',
    responsibilities: ['Network issues in the IT Department'],
    permissions: ['accept_work', 'start_work', 'upload_evidence', 'mark_work_completed', 'view_department_complaints'],
  },

  // 2. Mathumitha Mam
  mathumitha: {
    id: 'mathumitha',
    tenantId: 'mam-cet-demo',
    name: 'Mathumitha Mam',
    email: 'Not configured',
    role: 'coordinator',
    employeeId: 'Not configured',
    designation: 'IT Department HOD',
    department: 'IT',
    itStaffName: 'Mathumitha Mam',
    itStaffRole: 'IT Department HOD',
    phone: 'Not configured',
    responsibilities: ['IT Department HOD'],
    permissions: [
      'view_department_complaints',
      'view_all_complaints',
      'assign_staff',
      'override_priority',
      'escalate_complaint',
    ],
  },
  coordinator: {
    id: 'mathumitha',
    tenantId: 'mam-cet-demo',
    name: 'Mathumitha Mam',
    email: 'Not configured',
    role: 'coordinator',
    employeeId: 'Not configured',
    designation: 'IT Department HOD',
    department: 'IT',
    itStaffName: 'Mathumitha Mam',
    itStaffRole: 'IT Department HOD',
    phone: 'Not configured',
    responsibilities: ['IT Department HOD'],
    permissions: [
      'view_department_complaints',
      'view_all_complaints',
      'assign_staff',
      'override_priority',
      'escalate_complaint',
    ],
  },

  // 3. Lillypet Mam
  lillypet: {
    id: 'lillypet',
    tenantId: 'mam-cet-demo',
    name: 'Lillypet Mam',
    email: 'Not configured',
    role: 'coordinator',
    employeeId: 'Not configured',
    designation: 'Not configured',
    department: 'IT',
    itStaffName: 'Lillypet Mam',
    itStaffRole: '2nd Year Class Coordinator',
    phone: 'Not configured',
    responsibilities: ['2nd Year Class Coordinator'],
    permissions: ['view_department_complaints', 'accept_work', 'start_work', 'upload_evidence', 'mark_work_completed'],
  },

  // 4. Revathy Mam
  revathy: {
    id: 'revathy',
    tenantId: 'mam-cet-demo',
    name: 'Revathy Mam',
    email: 'Not configured',
    role: 'coordinator',
    employeeId: 'Not configured',
    designation: 'Not configured',
    department: 'IT',
    itStaffName: 'Revathy Mam',
    itStaffRole: '3rd Year Class Coordinator',
    phone: 'Not configured',
    responsibilities: ['3rd Year Class Coordinator'],
    permissions: ['view_department_complaints', 'accept_work', 'start_work', 'upload_evidence', 'mark_work_completed'],
  },

  // 5. Priyanka Mam
  priyanka: {
    id: 'priyanka',
    tenantId: 'mam-cet-demo',
    name: 'Priyanka Mam',
    email: 'Not configured',
    role: 'coordinator',
    employeeId: 'Not configured',
    designation: 'Not configured',
    department: 'IT',
    itStaffName: 'Priyanka Mam',
    itStaffRole: 'Final Year Class Coordinator',
    phone: 'Not configured',
    responsibilities: [
      'Final Year Class Coordinator',
      'Placement coordination',
      'Coordination of participation in activities/events outside the college',
    ],
    permissions: ['view_department_complaints', 'accept_work', 'start_work', 'upload_evidence', 'mark_work_completed'],
  },

  // Admin persona maps to Mathumitha Mam (IT Department HOD)
  admin: {
    id: 'admin',
    tenantId: 'mam-cet-demo',
    name: 'Mathumitha Mam',
    email: 'Not configured',
    role: 'admin',
    employeeId: 'Not configured',
    designation: 'IT Department HOD',
    department: 'IT',
    phone: 'Not configured',
    permissions: [
      'view_all_complaints',
      'assign_staff',
      'override_priority',
      'manage_departments',
      'manage_locations',
      'manage_sla',
      'declare_incident',
      'view_audit_logs',
    ],
  },
};

export const MAM_CAMPUS_BUILDINGS = [
  'Information Technology Block',
];

export const CAMPUS_BUILDINGS = MAM_CAMPUS_BUILDINGS;

export const INITIAL_MAM_LOCATIONS: CampusLocationConfig[] = [
  {
    id: 'loc-mam-1',
    tenantId: 'mam-cet-demo',
    building: 'Information Technology Block',
    floor: '1st Floor',
    room: 'IT Classroom',
    type: 'Classroom',
    qrCode: 'CF:MAM:IT-BLOCK:FL-1:RM-101',
    description: 'Information Technology Department',
  },
  {
    id: 'loc-mam-2',
    tenantId: 'mam-cet-demo',
    building: 'Information Technology Block',
    floor: '2nd Floor',
    room: 'IT Laboratory',
    type: 'Lab',
    qrCode: 'CF:MAM:IT-BLOCK:FL-2:RM-201',
    description: 'Information Technology Department',
  },
];

export const DEPARTMENTS_LIST: { name: Department; icon: string; head: string; email: string; type?: 'Academic' | 'Service' }[] = [
  { name: 'IT' as Department, icon: 'Laptop', head: 'Mathumitha Mam', email: 'Not configured', type: 'Academic' },
];

export const INITIAL_SLA_RULES: Record<Priority, SLARule> = {
  Critical: {
    priority: 'Critical',
    maxResolutionHours: 2,
    warnThresholdHours: 1,
    autoEscalate: true,
  },
  High: {
    priority: 'High',
    maxResolutionHours: 8,
    warnThresholdHours: 4,
    autoEscalate: true,
  },
  Medium: {
    priority: 'Medium',
    maxResolutionHours: 24,
    warnThresholdHours: 12,
    autoEscalate: false,
  },
  Low: {
    priority: 'Low',
    maxResolutionHours: 72,
    warnThresholdHours: 36,
    autoEscalate: false,
  },
};

/**
 * INITIAL COMPLAINTS for MAMCET Information Technology (IT) Department:
 * Mapped ONLY to the 5 provided staff per the 7 routing rules:
 * - Network issue → Analraj Sir
 * - IT Department HOD → Mathumitha Mam
 * - 2nd Year Class Coordinator → Lillypet Mam
 * - 3rd Year Class Coordinator → Revathy Mam
 * - Final Year Class Coordinator → Priyanka Mam
 * - Placement coordination → Priyanka Mam
 * - Outside-college activity/event participation coordination → Priyanka Mam
 */
/**
 * Real-time Complaint Database Initial State:
 * 100% dynamic - NO sample, demo, mock, or simulated complaint data.
 * The system starts completely fresh with 0 preloaded complaints.
 */
export const INITIAL_COMPLAINTS: Complaint[] = [];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [];

export const INITIAL_INCIDENTS: CampusIncident[] = [];

export const CAMPUS_HOTSPOTS: HotspotArea[] = [];

export const CAMPUS_QR_CODES = [
  {
    code: 'CF:MAM:IT-BLOCK:FL-1:RM-101',
    label: 'M.A.M. CET - IT Block, 1st Floor - IT Classroom',
    building: 'Information Technology Block',
    floor: '1st Floor',
    room: 'IT Classroom',
    campus: 'M.A.M. College of Engineering and Technology',
  },
  {
    code: 'CF:MAM:IT-BLOCK:FL-2:RM-201',
    label: 'M.A.M. CET - IT Block, 2nd Floor - IT Laboratory',
    building: 'Information Technology Block',
    floor: '2nd Floor',
    room: 'IT Laboratory',
    campus: 'M.A.M. College of Engineering and Technology',
  },
];
