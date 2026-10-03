import { Category, Department, ComplaintLocation } from '../../types';
import { matchITStaffResponsibility } from '../../data/mamcetItDepartment';

export interface RoutingRule {
  id: string;
  category: Category;
  targetDepartment: Department;
  keywords: string[];
}

export const DEFAULT_ROUTING_RULES: RoutingRule[] = [
  {
    id: 'rule-net',
    category: 'Network',
    targetDepartment: 'IT',
    keywords: ['wifi', 'wi-fi', 'router', 'internet', 'lan', 'ethernet', 'cable', 'dns', 'network'],
  },
  {
    id: 'rule-other',
    category: 'Other',
    targetDepartment: 'IT',
    keywords: [],
  },
];

/**
 * Smart Department Routing Engine for MAMCET Information Technology Department
 */
export function routeComplaintToDepartment(
  category: Category,
  title: string,
  description: string,
  _location: ComplaintLocation,
  _customRules: RoutingRule[] = DEFAULT_ROUTING_RULES
): { department: Department; ruleMatched: string; confidence: number } {
  const match = matchITStaffResponsibility({
    title,
    description,
    category,
  });

  return {
    department: 'IT',
    ruleMatched: match.matchedRule,
    confidence: match.confidence,
  };
}
