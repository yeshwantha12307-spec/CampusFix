import { ITStaffName, StudentYear } from '../types';

export interface ITStaffRecord {
  id: string;
  name: ITStaffName;
  designation: string; // Only assigned if explicitly provided; otherwise 'Not configured'
  responsibilities: string[];
  email: string;
  phone: string;
  targetYear?: StudentYear;
}

export const MAMCET_COLLEGE = {
  id: 'mam-cet-demo',
  name: 'M.A.M. College of Engineering and Technology',
  shortName: 'MAMCET',
  code: 'MAMCET',
  domain: 'Not configured',
  city: 'Not configured',
  state: 'Not configured',
};

export const MAMCET_IT_DEPARTMENT = {
  id: 'dept-it',
  name: 'Information Technology',
  code: 'IT',
  collegeId: MAMCET_COLLEGE.id,
  building: 'Not configured',
  floors: [],
  hodName: 'Mathumitha Mam',
  hodDesignation: 'IT Department HOD',
};

/**
 * ONLY PROVIDED STAFF DATA:
 * - Analraj Sir: Responsibility: Network issues in the IT Department
 * - Mathumitha Mam: Designation: IT Department HOD
 * - Lillypet Mam: Responsibility: 2nd Year Class Coordinator
 * - Revathy Mam: Responsibility: 3rd Year Class Coordinator
 * - Priyanka Mam: Responsibility: Final Year Class Coordinator, Placement coordination, Coordination of participation in activities/events outside the college
 * 
 * Strict Data Rule:
 * Use ONLY these names and responsibilities.
 * Do NOT infer any additional responsibilities.
 * Do NOT assign any designation unless explicitly provided above.
 * If any required information is not provided above, leave it empty or show "Not configured".
 */
export const IT_STAFF_RECORDS: Record<string, ITStaffRecord> = {
  analraj: {
    id: 'analraj',
    name: 'Analraj Sir',
    designation: 'Not configured',
    responsibilities: ['Network issues in the IT Department'],
    email: 'Not configured',
    phone: 'Not configured',
  },

  mathumitha: {
    id: 'mathumitha',
    name: 'Mathumitha Mam',
    designation: 'IT Department HOD',
    responsibilities: ['IT Department HOD'],
    email: 'Not configured',
    phone: 'Not configured',
  },

  lillypet: {
    id: 'lillypet',
    name: 'Lillypet Mam',
    designation: 'Not configured',
    responsibilities: ['2nd Year Class Coordinator'],
    email: 'Not configured',
    phone: 'Not configured',
    targetYear: '2nd Year',
  },

  revathy: {
    id: 'revathy',
    name: 'Revathy Mam',
    designation: 'Not configured',
    responsibilities: ['3rd Year Class Coordinator'],
    email: 'Not configured',
    phone: 'Not configured',
    targetYear: '3rd Year',
  },

  priyanka: {
    id: 'priyanka',
    name: 'Priyanka Mam',
    designation: 'Not configured',
    responsibilities: [
      'Final Year Class Coordinator',
      'Placement coordination',
      'Coordination of participation in activities/events outside the college',
    ],
    email: 'Not configured',
    phone: 'Not configured',
    targetYear: 'Final Year',
  },
};

export interface ITStaffMatchResult {
  staffName: ITStaffName;
  staffRole: string;
  staffDesignation: string;
  staffEmail: string;
  staffId: string;
  reasoning: string;
  matchedRule: string;
  confidence: number;
}

/**
 * ONLY PROVIDED ROUTING RULES:
 * - Network issue: → Analraj Sir
 * - IT Department HOD: → Mathumitha Mam
 * - 2nd Year Class Coordinator: → Lillypet Mam
 * - 3rd Year Class Coordinator: → Revathy Mam
 * - Final Year Class Coordinator: → Priyanka Mam
 * - Placement coordination: → Priyanka Mam
 * - Outside-college activity/event participation coordination: → Priyanka Mam
 * 
 * Do not create any other routing rules.
 */
export function matchITStaffResponsibility(
  paramsOrText:
    | {
        title?: string;
        description?: string;
        category?: string;
        reporterYear?: StudentYear | string;
        confidence?: number;
      }
    | string,
  reporterYearArg?: StudentYear | string
): ITStaffMatchResult {
  let title = '';
  let description = '';
  let category = '';
  let year: StudentYear | string | undefined = reporterYearArg;

  if (typeof paramsOrText === 'string') {
    title = paramsOrText;
    description = '';
    category = '';
  } else {
    title = paramsOrText.title || '';
    description = paramsOrText.description || '';
    category = paramsOrText.category || '';
    year = paramsOrText.reporterYear || year;
  }

  const text = `${title} ${description} ${category}`.toLowerCase();

  // 1. Network issue → Analraj Sir
  const isNetwork =
    category === 'Network' ||
    text.includes('network') ||
    text.includes('wi-fi') ||
    text.includes('wifi') ||
    text.includes('lan') ||
    text.includes('internet') ||
    text.includes('router') ||
    text.includes('switch');

  if (isNetwork) {
    return {
      staffName: 'Analraj Sir',
      staffRole: 'Network issues in the IT Department',
      staffDesignation: 'Not configured',
      staffEmail: 'Not configured',
      staffId: IT_STAFF_RECORDS.analraj.id,
      reasoning: 'Matched Network issue routing rule. Routed to Analraj Sir.',
      matchedRule: 'Network issue → Analraj Sir',
      confidence: 95,
    };
  }

  // 2. Placement coordination → Priyanka Mam
  const isPlacement =
    text.includes('placement') ||
    text.includes('campus drive') ||
    text.includes('interview') ||
    text.includes('recruitment');

  if (isPlacement) {
    return {
      staffName: 'Priyanka Mam',
      staffRole: 'Placement coordination',
      staffDesignation: 'Not configured',
      staffEmail: 'Not configured',
      staffId: IT_STAFF_RECORDS.priyanka.id,
      reasoning: 'Matched Placement coordination routing rule. Routed to Priyanka Mam.',
      matchedRule: 'Placement coordination → Priyanka Mam',
      confidence: 95,
    };
  }

  // 3. Outside-college activity/event participation coordination → Priyanka Mam
  const isOutsideCollege =
    text.includes('outside college') ||
    text.includes('outside the college') ||
    text.includes('external activity') ||
    text.includes('external college') ||
    text.includes('symposium') ||
    text.includes('hackathon') ||
    text.includes('inter-college');

  if (isOutsideCollege) {
    return {
      staffName: 'Priyanka Mam',
      staffRole: 'Coordination of participation in activities/events outside the college',
      staffDesignation: 'Not configured',
      staffEmail: 'Not configured',
      staffId: IT_STAFF_RECORDS.priyanka.id,
      reasoning: 'Matched Outside-college activity/event participation coordination routing rule. Routed to Priyanka Mam.',
      matchedRule: 'Outside-college activity/event participation coordination → Priyanka Mam',
      confidence: 95,
    };
  }

  // 4. Final Year Class Coordinator → Priyanka Mam
  const isFinalYear =
    year === 'Final Year' ||
    text.includes('final year') ||
    text.includes('4th year');

  if (isFinalYear) {
    return {
      staffName: 'Priyanka Mam',
      staffRole: 'Final Year Class Coordinator',
      staffDesignation: 'Not configured',
      staffEmail: 'Not configured',
      staffId: IT_STAFF_RECORDS.priyanka.id,
      reasoning: 'Matched Final Year Class Coordinator routing rule. Routed to Priyanka Mam.',
      matchedRule: 'Final Year Class Coordinator → Priyanka Mam',
      confidence: 95,
    };
  }

  // 5. 3rd Year Class Coordinator → Revathy Mam
  const isThirdYear =
    year === '3rd Year' ||
    text.includes('3rd year') ||
    text.includes('third year');

  if (isThirdYear) {
    return {
      staffName: 'Revathy Mam',
      staffRole: '3rd Year Class Coordinator',
      staffDesignation: 'Not configured',
      staffEmail: 'Not configured',
      staffId: IT_STAFF_RECORDS.revathy.id,
      reasoning: 'Matched 3rd Year Class Coordinator routing rule. Routed to Revathy Mam.',
      matchedRule: '3rd Year Class Coordinator → Revathy Mam',
      confidence: 95,
    };
  }

  // 6. 2nd Year Class Coordinator → Lillypet Mam
  const isSecondYear =
    year === '2nd Year' ||
    text.includes('2nd year') ||
    text.includes('second year');

  if (isSecondYear) {
    return {
      staffName: 'Lillypet Mam',
      staffRole: '2nd Year Class Coordinator',
      staffDesignation: 'Not configured',
      staffEmail: 'Not configured',
      staffId: IT_STAFF_RECORDS.lillypet.id,
      reasoning: 'Matched 2nd Year Class Coordinator routing rule. Routed to Lillypet Mam.',
      matchedRule: '2nd Year Class Coordinator → Lillypet Mam',
      confidence: 95,
    };
  }

  // 7. IT Department HOD → Mathumitha Mam (and default for any other IT complaint)
  return {
    staffName: 'Mathumitha Mam',
    staffRole: 'IT Department HOD',
    staffDesignation: 'IT Department HOD',
    staffEmail: 'Not configured',
    staffId: IT_STAFF_RECORDS.mathumitha.id,
    reasoning: 'Matched IT Department HOD routing rule. Routed to Mathumitha Mam.',
    matchedRule: 'IT Department HOD → Mathumitha Mam',
    confidence: 90,
  };
}
