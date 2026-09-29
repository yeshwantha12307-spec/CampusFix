import { Priority, Category, ComplaintLocation } from '../../types';

export interface PriorityEvaluation {
  priority: Priority;
  severity: number; // 1 to 10
  urgency: 'Immediate' | 'Urgent' | 'Standard' | 'Low';
  suggestedSlaHours: number;
  reasoning: string;
  isSafetyHazard: boolean;
}

/**
 * Smart Priority Calculation Engine
 * Analyzes semantic hazards, physical safety risks, affected user scale, and location sensitivity.
 */
export function calculateSmartPriority(
  title: string,
  description: string,
  category: Category,
  location: ComplaintLocation,
  affectedCount: number = 1
): PriorityEvaluation {
  const combined = `${title} ${description} ${location.building} ${location.room}`.toLowerCase();

  // 1. Critical Safety Hazards (Extreme danger, life/fire risk, electrocution, major flood)
  const criticalHazards = [
    'electric shock',
    'shock',
    'spark',
    'sparking',
    'fire',
    'explosion',
    'smoke',
    'burst pipe',
    'flooding near electricity',
    'short circuit',
    'gas leak',
    'ceiling collapse',
    'fall hazard',
    'structural damage',
    'high voltage',
    'water leaking on electrical',
    'breaker trip',
  ];

  for (const hazard of criticalHazards) {
    if (combined.includes(hazard)) {
      return {
        priority: 'Critical',
        severity: 9,
        urgency: 'Immediate',
        suggestedSlaHours: 2,
        reasoning: `Critical hazard detected (${hazard}). Poses direct safety or property risk requiring emergency response.`,
        isSafetyHazard: true,
      };
    }
  }

  // 2. High Priority (Academic disruption, campus-wide outage, server room, exam hall, entire floor)
  const highImpact = [
    'entire block',
    'server room',
    'exam',
    'online test',
    'online quiz',
    'symposium',
    'lecture hall',
    'no water in hostel',
    'sewage overflow',
    'main server',
    'access point down',
    'no power',
    'blackout',
    'projector dead',
  ];

  for (const impact of highImpact) {
    if (combined.includes(impact)) {
      return {
        priority: 'High',
        severity: 7,
        urgency: 'Urgent',
        suggestedSlaHours: 6,
        reasoning: `High operational impact identified (${impact}). Affects ongoing academic or residential functioning.`,
        isSafetyHazard: false,
      };
    }
  }

  // 3. Multi-student aggregate threshold
  if (affectedCount >= 10) {
    return {
      priority: 'High',
      severity: 8,
      urgency: 'Urgent',
      suggestedSlaHours: 6,
      reasoning: `High community impact: ${affectedCount} affected students registered for this issue.`,
      isSafetyHazard: false,
    };
  }

  // 4. Category-based base priorities
  if (category === 'Electrical' || category === 'Plumbing' || category === 'Security') {
    return {
      priority: 'Medium',
      severity: 6,
      urgency: 'Standard',
      suggestedSlaHours: 24,
      reasoning: `Standard infrastructure maintenance required for ${category}.`,
      isSafetyHazard: false,
    };
  }

  if (category === 'Network' || category === 'Laboratory') {
    return {
      priority: 'Medium',
      severity: 5,
      urgency: 'Standard',
      suggestedSlaHours: 24,
      reasoning: 'Academic lab / connectivity maintenance request.',
      isSafetyHazard: false,
    };
  }

  // 5. Default Low Priority (Cosmetic, furniture repair, non-urgent sanitation)
  return {
    priority: 'Low',
    severity: 3,
    urgency: 'Low',
    suggestedSlaHours: 72,
    reasoning: 'Routine non-hazardous campus service request.',
    isSafetyHazard: false,
  };
}
