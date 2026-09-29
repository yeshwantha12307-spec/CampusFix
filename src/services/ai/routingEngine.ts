import { Category, Department, ComplaintLocation } from '../../types';

export interface RoutingRule {
  id: string;
  category: Category;
  targetDepartment: Department;
  keywords: string[];
  locationOverride?: {
    buildingKeyword?: string;
    department: Department;
  };
}

export const DEFAULT_ROUTING_RULES: RoutingRule[] = [
  {
    id: 'rule-net',
    category: 'Network',
    targetDepartment: 'IT Support',
    keywords: ['wifi', 'wi-fi', 'router', 'internet', 'lan', 'ethernet', 'cable', 'dns', 'firewall', 'network'],
  },
  {
    id: 'rule-elec',
    category: 'Electrical',
    targetDepartment: 'Electrical Maintenance',
    keywords: ['fan', 'light', 'tube light', 'bulb', 'switch', 'socket', 'plug', 'mcb', 'power', 'spark', 'shock', 'tripping', 'ac', 'chiller'],
  },
  {
    id: 'rule-plumb',
    category: 'Plumbing',
    targetDepartment: 'Plumbing & Water Works',
    keywords: ['water', 'pipe', 'leak', 'leakage', 'tap', 'faucet', 'sink', 'toilet', 'flush', 'geyser', 'drainage', 'seepage', 'overflow'],
  },
  {
    id: 'rule-sanit',
    category: 'Sanitation',
    targetDepartment: 'Sanitation & Housekeeping',
    keywords: ['clean', 'cleaning', 'garbage', 'trash', 'dustbin', 'refuse', 'odor', 'smell', 'hygiene', 'sweeper', 'pest', 'waste'],
  },
  {
    id: 'rule-hostel',
    category: 'Hostel',
    targetDepartment: 'Hostel Administration',
    keywords: ['hostel', 'mess', 'warden', 'room lock', 'cot', 'bed', 'almirah', 'curfew', 'dining', 'hostel gate'],
  },
  {
    id: 'rule-lab',
    category: 'Laboratory',
    targetDepartment: 'Laboratory & Technical Support',
    keywords: ['lab', 'computer', 'workstation', 'monitor', 'keyboard', 'oscilloscope', 'machine', 'projector', 'smart board'],
  },
  {
    id: 'rule-trans',
    category: 'Transport',
    targetDepartment: 'Transport Department',
    keywords: ['bus', 'shuttle', 'van', 'driver', 'route', 'bus stop', 'transport delay', 'commute'],
  },
  {
    id: 'rule-sec',
    category: 'Security',
    targetDepartment: 'Campus Security',
    keywords: ['security', 'guard', 'gate', 'theft', 'stolen', 'cctv', 'unauthorized', 'parking security', 'lost', 'found'],
  },
  {
    id: 'rule-furn',
    category: 'Furniture',
    targetDepartment: 'Estate & Civil Works',
    keywords: ['desk', 'bench', 'chair', 'table', 'podium', 'board', 'door hinge', 'broken seat'],
  },
  {
    id: 'rule-civil',
    category: 'Civil Works',
    targetDepartment: 'Estate & Civil Works',
    keywords: ['crack', 'wall', 'paint', 'tiles', 'pavement', 'road', 'roof', 'waterproofing', 'staircase', 'handrail'],
  },
  {
    id: 'rule-infra',
    category: 'Infrastructure',
    targetDepartment: 'Estate & Civil Works',
    keywords: ['lift', 'elevator', 'door', 'window', 'glass', 'partition', 'shutter', 'ceiling'],
  },
  {
    id: 'rule-other',
    category: 'Other',
    targetDepartment: 'General Administration',
    keywords: [],
  },
];

/**
 * Smart Department Routing Engine
 * Maps reported issues to the designated campus operational department.
 */
export function routeComplaintToDepartment(
  category: Category,
  title: string,
  description: string,
  location: ComplaintLocation,
  customRules: RoutingRule[] = DEFAULT_ROUTING_RULES
): { department: Department; ruleMatched: string; confidence: number } {
  const text = `${title} ${description}`.toLowerCase();
  const buildingLower = location.building.toLowerCase();

  // 1. Hostel Location Special Routing
  if (buildingLower.includes('hostel') && (category === 'Sanitation' || category === 'Furniture')) {
    return {
      department: 'Hostel Administration',
      ruleMatched: 'Hostel Facility Priority Rule',
      confidence: 94,
    };
  }

  // 2. Match configured rules by category
  const matchingRule = customRules.find((r) => r.category === category);
  if (matchingRule) {
    // Check if location override matches
    if (matchingRule.locationOverride?.buildingKeyword && buildingLower.includes(matchingRule.locationOverride.buildingKeyword.toLowerCase())) {
      return {
        department: matchingRule.locationOverride.department,
        ruleMatched: `Location Override (${matchingRule.locationOverride.buildingKeyword})`,
        confidence: 96,
      };
    }
    return {
      department: matchingRule.targetDepartment,
      ruleMatched: `Category Mapping (${category} → ${matchingRule.targetDepartment})`,
      confidence: 95,
    };
  }

  // 3. Keyword-based heuristic match
  for (const rule of customRules) {
    for (const kw of rule.keywords) {
      if (text.includes(kw)) {
        return {
          department: rule.targetDepartment,
          ruleMatched: `Keyword Match ("${kw}")`,
          confidence: 91,
        };
      }
    }
  }

  // 4. Default fallback
  return {
    department: 'General Administration',
    ruleMatched: 'General Campus Default',
    confidence: 80,
  };
}
