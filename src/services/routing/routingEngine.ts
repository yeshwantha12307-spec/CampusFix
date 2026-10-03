import { Category, Priority, RoutingRule, ITStaffName, ITStaffRole, StudentYear } from '../../types';
import { isCrossDepartmentIssue } from './departmentResolver';
import { IssueClassification } from './issueClassifier';
import { PriorityEvaluation } from './priorityEngine';
import { matchITStaffResponsibility, IT_STAFF_RECORDS } from '../../data/mamcetItDepartment';

export interface RoutingResult {
  reportedDepartment: string;
  responsibleDepartment: string;
  responsibleTeam: string;
  responsibleDepartmentId: string;
  responsibleTeamId: string;
  responsibleStaffName: ITStaffName | string;
  responsibleStaffRole: ITStaffRole | string;
  assignedTime: string;
  category: Category;
  subCategory: string;
  priority: Priority;
  severity: number;
  confidence: number;
  isCrossDepartment: boolean;
  reasoningSummary: string;
  ruleMatched: string;
  requiresAdminReview: boolean;
  suggestedSlaHours: number;
}

/**
 * ONLY PROVIDED ROUTING RULES:
 * 1. Network issue: → Analraj Sir
 * 2. IT Department HOD: → Mathumitha Mam
 * 3. 2nd Year Class Coordinator: → Lillypet Mam
 * 4. 3rd Year Class Coordinator: → Revathy Mam
 * 5. Final Year Class Coordinator: → Priyanka Mam
 * 6. Placement coordination: → Priyanka Mam
 * 7. Outside-college activity/event participation coordination: → Priyanka Mam
 * 
 * Do not create any other routing rules.
 */
export const DEFAULT_MAMCET_ROUTING_RULES: RoutingRule[] = [
  {
    id: 'rule-network-analraj',
    category: 'Network',
    subCategory: 'Network issues in the IT Department',
    responsible_department_id: 'IT',
    responsible_team_id: 'Network issues in the IT Department',
    responsibleDepartment: 'IT',
    responsibleTeam: 'Network issues in the IT Department',
    priority: 'High',
    sla_hours: 4,
    slaHours: 4,
    is_active: true,
    isActive: true,
    keywords: ['network', 'wifi', 'wi-fi', 'lan', 'internet', 'router', 'switch'],
    description: 'Network issue → Analraj Sir (Responsibility: Network issues in the IT Department)',
  },
  {
    id: 'rule-2nd-year-lillypet',
    category: 'Other',
    subCategory: '2nd Year Class Coordinator',
    responsible_department_id: 'IT',
    responsible_team_id: '2nd Year Class Coordinator',
    responsibleDepartment: 'IT',
    responsibleTeam: '2nd Year Class Coordinator',
    priority: 'Medium',
    sla_hours: 12,
    slaHours: 12,
    is_active: true,
    isActive: true,
    keywords: ['2nd year', 'second year'],
    description: '2nd Year Class Coordinator → Lillypet Mam (Responsibility: 2nd Year Class Coordinator)',
  },
  {
    id: 'rule-3rd-year-revathy',
    category: 'Other',
    subCategory: '3rd Year Class Coordinator',
    responsible_department_id: 'IT',
    responsible_team_id: '3rd Year Class Coordinator',
    responsibleDepartment: 'IT',
    responsibleTeam: '3rd Year Class Coordinator',
    priority: 'Medium',
    sla_hours: 12,
    slaHours: 12,
    is_active: true,
    isActive: true,
    keywords: ['3rd year', 'third year'],
    description: '3rd Year Class Coordinator → Revathy Mam (Responsibility: 3rd Year Class Coordinator)',
  },
  {
    id: 'rule-final-year-priyanka',
    category: 'Other',
    subCategory: 'Final Year Class Coordinator',
    responsible_department_id: 'IT',
    responsible_team_id: 'Final Year Class Coordinator',
    responsibleDepartment: 'IT',
    responsibleTeam: 'Final Year Class Coordinator',
    priority: 'Medium',
    sla_hours: 12,
    slaHours: 12,
    is_active: true,
    isActive: true,
    keywords: ['final year', '4th year'],
    description: 'Final Year Class Coordinator → Priyanka Mam (Responsibility: Final Year Class Coordinator)',
  },
  {
    id: 'rule-placement-priyanka',
    category: 'Other',
    subCategory: 'Placement coordination',
    responsible_department_id: 'IT',
    responsible_team_id: 'Placement coordination',
    responsibleDepartment: 'IT',
    responsibleTeam: 'Placement coordination',
    priority: 'High',
    sla_hours: 8,
    slaHours: 8,
    is_active: true,
    isActive: true,
    keywords: ['placement', 'campus drive', 'interview', 'recruitment'],
    description: 'Placement coordination → Priyanka Mam (Responsibility: Placement coordination)',
  },
  {
    id: 'rule-outside-college-priyanka',
    category: 'Other',
    subCategory: 'Coordination of participation in activities/events outside the college',
    responsible_department_id: 'IT',
    responsible_team_id: 'Coordination of participation in activities/events outside the college',
    responsibleDepartment: 'IT',
    responsibleTeam: 'Coordination of participation in activities/events outside the college',
    priority: 'Medium',
    sla_hours: 12,
    slaHours: 12,
    is_active: true,
    isActive: true,
    keywords: ['outside college', 'outside the college', 'external activity', 'symposium', 'hackathon'],
    description: 'Outside-college activity/event participation coordination → Priyanka Mam',
  },
  {
    id: 'rule-hod-mathumitha',
    category: 'Other',
    subCategory: 'IT Department HOD',
    responsible_department_id: 'IT',
    responsible_team_id: 'IT Department HOD',
    responsibleDepartment: 'IT',
    responsibleTeam: 'IT Department HOD',
    priority: 'Medium',
    sla_hours: 24,
    slaHours: 24,
    is_active: true,
    isActive: true,
    keywords: ['hod', 'administration', 'escalated'],
    description: 'IT Department HOD → Mathumitha Mam (Designation: IT Department HOD)',
  },
];

/**
 * Intelligent Issue Routing Engine for MAMCET Information Technology Department
 */
export function routeComplaint(
  classification: IssueClassification,
  priorityEval: PriorityEvaluation,
  _location: { building: string; floor?: string; room?: string },
  _reporterDepartmentInput?: string,
  _configuredRules: RoutingRule[] = DEFAULT_MAMCET_ROUTING_RULES,
  reporterYear?: StudentYear | string,
  problemContext?: { title?: string; description?: string }
): RoutingResult {
  // Only active department is Information Technology (IT)
  const reportedDepartment = 'IT';
  const responsibleDepartment = 'IT';
  const responsibleDepartmentId = 'dept-it';

  // Exact IT Staff Responsibility Matching using provided rules
  const itStaffMatch = matchITStaffResponsibility({
    title: problemContext?.title || classification.detectedProblem || '',
    description: problemContext?.description || '',
    category: classification.category,
    reporterYear,
    confidence: classification.confidence,
  });

  const responsibleStaffName = itStaffMatch.staffName;
  const responsibleStaffRole = itStaffMatch.staffRole;
  const responsibleTeam = itStaffMatch.staffRole;
  const responsibleTeamId = itStaffMatch.staffId;
  const assignedTime = new Date().toISOString();

  const isCross = isCrossDepartmentIssue(reportedDepartment, responsibleDepartment);

  const effectivePriority = priorityEval.priority;
  const effectiveSla = priorityEval.suggestedSlaHours || (effectivePriority === 'Critical' ? 2 : effectivePriority === 'High' ? 8 : 24);

  return {
    reportedDepartment,
    responsibleDepartment,
    responsibleTeam,
    responsibleDepartmentId,
    responsibleTeamId,
    responsibleStaffName,
    responsibleStaffRole,
    assignedTime,
    category: classification.category,
    subCategory: classification.subCategory,
    priority: effectivePriority,
    severity: priorityEval.severity,
    confidence: classification.confidence,
    isCrossDepartment: isCross,
    reasoningSummary: itStaffMatch.reasoning,
    ruleMatched: itStaffMatch.matchedRule,
    requiresAdminReview: classification.requiresAdminReview || itStaffMatch.confidence < 70,
    suggestedSlaHours: effectiveSla,
  };
}
