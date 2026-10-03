import { Category, Priority } from '../../types';

export interface PriorityEvaluation {
  priority: Priority;
  severity: number; // 1 to 10
  suggestedSlaHours: number;
  urgency: 'Immediate' | 'Urgent' | 'Standard' | 'Low';
  reasoning: string;
  isSafetyHazard: boolean;
  isMultiHazard: boolean; // e.g. Water leak near electrical equipment
}

export function evaluateSmartPriority(
  title: string,
  description: string,
  category: Category,
  location?: { building?: string; room?: string },
  affectedStudentsCount: number = 1
): PriorityEvaluation {
  const combined = `${title} ${description} ${location?.building || ''} ${location?.room || ''}`.toLowerCase();

  // Multi-Hazard check: Water + Electrical
  const hasWater = combined.includes('water') || combined.includes('leak') || combined.includes('pipe');
  const hasElectricity =
    combined.includes('electric') ||
    combined.includes('spark') ||
    combined.includes('panel') ||
    combined.includes('distribution') ||
    combined.includes('switchboard') ||
    combined.includes('wiring');

  if (hasWater && hasElectricity) {
    return {
      priority: 'Critical',
      severity: 10,
      suggestedSlaHours: 2,
      urgency: 'Immediate',
      reasoning:
        'Dual-hazard detected: Active water leakage interacting with electrical infrastructure. Extreme shock and fire hazard requiring immediate isolation.',
      isSafetyHazard: true,
      isMultiHazard: true,
    };
  }

  // 1. Critical Safety Hazards (Direct danger to life or fire/explosion)
  const criticalSafetyTriggers = [
    'spark',
    'sparking',
    'electric shock',
    'shock',
    'short circuit',
    'fire',
    'explosion',
    'smoke',
    'gas leak',
    'burst pipe',
    'ceiling collapse',
    'structural collapse',
    'transformer trip',
  ];

  for (const trigger of criticalSafetyTriggers) {
    if (combined.includes(trigger)) {
      return {
        priority: 'Critical',
        severity: 9,
        suggestedSlaHours: 2,
        urgency: 'Immediate',
        reasoning: `Critical life-safety hazard identified (${trigger}). Triggers emergency technician dispatch protocol.`,
        isSafetyHazard: true,
        isMultiHazard: false,
      };
    }
  }

  // 2. High Operational Priority (Academic disruption, exam session, lab outage)
  const highImpactTriggers = [
    'exam',
    'online test',
    'quiz',
    'symposium',
    'server down',
    'entire floor',
    'entire block',
    'blackout',
    'no water in hostel',
    'sewer overflow',
    'access point down',
    'cnc router',
    'spindle motor',
    'workshop equipment',
    'ac not working',
    'water pipe leak',
    'pipe leak',
    'leak aagudhu',
  ];

  for (const trigger of highImpactTriggers) {
    if (combined.includes(trigger)) {
      return {
        priority: 'High',
        severity: 8,
        suggestedSlaHours: 8,
        urgency: 'Urgent',
        reasoning: `High priority: ${trigger} impacts scheduled academic, lab or residential operations.`,
        isSafetyHazard: false,
        isMultiHazard: false,
      };
    }
  }

  // 3. Multi-student scale threshold
  if (affectedStudentsCount >= 5) {
    return {
      priority: 'High',
      severity: 7,
      suggestedSlaHours: 8,
      urgency: 'Urgent',
      reasoning: `High community impact: ${affectedStudentsCount} students reported or subscribed to this issue.`,
      isSafetyHazard: false,
      isMultiHazard: false,
    };
  }

  // 4. Standard Categories (Medium)
  if (category === 'Plumbing' || category === 'Electrical' || category === 'Network' || category === 'Security') {
    return {
      priority: 'Medium',
      severity: 6,
      suggestedSlaHours: 24,
      urgency: 'Standard',
      reasoning: `Standard campus operational repair required for ${category}.`,
      isSafetyHazard: false,
      isMultiHazard: false,
    };
  }

  // 5. Default Routine (Low)
  return {
    priority: 'Low',
    severity: 3,
    suggestedSlaHours: 72,
    urgency: 'Low',
    reasoning: 'Routine non-hazardous campus service request.',
    isSafetyHazard: false,
    isMultiHazard: false,
  };
}
