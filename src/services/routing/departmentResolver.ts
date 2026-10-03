import { AcademicDepartment, Department } from '../../types';

export interface AcademicDepartmentConfig {
  id: string;
  code: AcademicDepartment;
  name: string;
  shortName: string;
  blockName: string;
  headName: string;
  headDesignation: string;
  headEmail: string;
  floors: string[];
}

export interface ServiceTeamConfig {
  id: string;
  name: string;
  leadTechnician: string;
  email: string;
  specialization: string;
  slaTargetHours: number;
}

export interface ServiceDepartmentConfig {
  id: string;
  department: Department;
  name: string;
  head: string;
  email: string;
  categoryAffinity: string[];
  teams: ServiceTeamConfig[];
}

/**
 * ONLY COLLEGE: M.A.M. College of Engineering and Technology
 * ONLY DEPARTMENT: Information Technology (IT)
 * Staff: Mathumitha Mam (IT Department HOD)
 * No other department or staff configured.
 */
export const MAMCET_ACADEMIC_DEPARTMENTS: AcademicDepartmentConfig[] = [
  {
    id: 'dept-it',
    code: 'IT',
    name: 'Information Technology',
    shortName: 'IT',
    blockName: 'Not configured',
    headName: 'Mathumitha Mam',
    headDesignation: 'IT Department HOD',
    headEmail: 'Not configured',
    floors: [],
  },
];

export const MAMCET_SERVICE_DEPARTMENTS: ServiceDepartmentConfig[] = [
  {
    id: 'srv-it',
    department: 'IT',
    name: 'Information Technology',
    head: 'Mathumitha Mam',
    email: 'Not configured',
    categoryAffinity: ['Network', 'Other'],
    teams: [
      {
        id: 'team-it-network',
        name: 'Network issues in the IT Department',
        leadTechnician: 'Analraj Sir',
        email: 'Not configured',
        specialization: 'Network issues in the IT Department',
        slaTargetHours: 4,
      },
    ],
  },
];

/**
 * Resolves the reporter's home department.
 * The ONLY active department is Information Technology (IT).
 */
export function resolveReporterDepartment(
  _userDepartment?: string,
  _buildingName?: string
): string {
  return 'IT';
}

/**
 * Core Cross-Department Condition:
 * In this single-department phase, department is Information Technology (IT).
 */
export function isCrossDepartmentIssue(
  reportedDepartment: string,
  responsibleDepartment: string
): boolean {
  if (!reportedDepartment || !responsibleDepartment) return false;
  return reportedDepartment.trim().toLowerCase() !== responsibleDepartment.trim().toLowerCase();
}

export function isAcademicDepartment(deptName: string): boolean {
  return deptName.toLowerCase() === 'it' || deptName.toLowerCase().includes('information technology');
}

export function getTeamsForResponsibleDepartment(deptName: string): ServiceTeamConfig[] {
  const dept = MAMCET_SERVICE_DEPARTMENTS.find(
    (d) =>
      d.department.toLowerCase() === deptName.toLowerCase() ||
      d.name.toLowerCase().includes(deptName.toLowerCase())
  );
  return dept ? dept.teams : [];
}

export function getTeamNamesForDepartment(deptName: string): string[] {
  return getTeamsForResponsibleDepartment(deptName).map((t) => t.name);
}

export const ACADEMIC_DEPARTMENTS = MAMCET_ACADEMIC_DEPARTMENTS;
export const SERVICE_DEPARTMENTS = MAMCET_SERVICE_DEPARTMENTS;
