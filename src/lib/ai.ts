// ==============================================================================
// CAMPUSFIX AI — INTELLIGENT TRIAGE & ROUTING ENGINE
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import {
  AIAnalysisResult,
  LocationType,
  ProblemTicket,
  SeverityLevel,
} from '@/types';
import {
  INITIAL_CATEGORIES,
  INITIAL_RESPONSIBLE_TEAMS,
  INITIAL_ROUTING_RULES,
} from './constants';

interface AIAnalyzeInput {
  title: string;
  description: string;
  locationName: string;
  locationType: LocationType;
  selectedCategoryId: string;
  existingTickets?: ProblemTicket[];
}

/**
 * Intelligent hybrid triage engine:
 * 1. Analyzes text for keywords and intent
 * 2. Determines or validates category
 * 3. Evaluates hazard/urgency to suggest severity
 * 4. Resolves configured routing rules (Problem Dept != Responsible Dept)
 * 5. Checks for duplicate or similar active issues in the same location
 */
export function analyzeProblemReport(input: AIAnalyzeInput): AIAnalysisResult {
  const text = `${input.title} ${input.description}`.toLowerCase();

  // 1. Keyword extraction & category scoring
  const keywords: string[] = [];
  const categoryScores: Record<string, number> = {};

  const keywordMap: Record<string, { catId: string; weight: number; severity?: SeverityLevel }[]> = {
    // Water & Plumbing
    water: [{ catId: 'cat-water', weight: 4 }],
    leak: [{ catId: 'cat-water', weight: 5, severity: 'HIGH' }],
    leakage: [{ catId: 'cat-water', weight: 5, severity: 'HIGH' }],
    tap: [{ catId: 'cat-water', weight: 5 }],
    pipe: [{ catId: 'cat-water', weight: 5, severity: 'HIGH' }],
    flood: [{ catId: 'cat-water', weight: 6, severity: 'HIGH' }],
    overflow: [{ catId: 'cat-water', weight: 5, severity: 'HIGH' }],
    drainage: [{ catId: 'cat-water', weight: 5 }],
    sink: [{ catId: 'cat-water', weight: 4 }],
    basin: [{ catId: 'cat-water', weight: 4 }],

    // Electrical
    light: [{ catId: 'cat-electrical', weight: 4 }],
    tubelight: [{ catId: 'cat-electrical', weight: 5 }],
    bulb: [{ catId: 'cat-electrical', weight: 4 }],
    fan: [{ catId: 'cat-electrical', weight: 4 }],
    switch: [{ catId: 'cat-electrical', weight: 4 }],
    spark: [{ catId: 'cat-electrical', weight: 6, severity: 'HIGH' }],
    sparking: [{ catId: 'cat-electrical', weight: 6, severity: 'HIGH' }],
    mcb: [{ catId: 'cat-electrical', weight: 5, severity: 'HIGH' }],
    shock: [{ catId: 'cat-electrical', weight: 7, severity: 'CRITICAL' }],
    power: [{ catId: 'cat-electrical', weight: 4 }],
    socket: [{ catId: 'cat-electrical', weight: 4 }],

    // Computer & Hardware
    pc: [{ catId: 'cat-computer', weight: 5 }],
    computer: [{ catId: 'cat-computer', weight: 5 }],
    monitor: [{ catId: 'cat-computer', weight: 5 }],
    keyboard: [{ catId: 'cat-computer', weight: 4 }],
    mouse: [{ catId: 'cat-computer', weight: 4 }],
    boot: [{ catId: 'cat-computer', weight: 5 }],
    cpu: [{ catId: 'cat-computer', weight: 5 }],
    desktop: [{ catId: 'cat-computer', weight: 5 }],

    // Network
    internet: [{ catId: 'cat-network', weight: 5 }],
    wifi: [{ catId: 'cat-network', weight: 5 }],
    lan: [{ catId: 'cat-network', weight: 5 }],
    cable: [{ catId: 'cat-network', weight: 4 }],
    switchboard: [{ catId: 'cat-electrical', weight: 4 }],
    router: [{ catId: 'cat-network', weight: 5 }],

    // Teaching equipment
    projector: [{ catId: 'cat-teaching-equip', weight: 6 }],
    hdmi: [{ catId: 'cat-teaching-equip', weight: 5 }],
    vga: [{ catId: 'cat-teaching-equip', weight: 4 }],
    mic: [{ catId: 'cat-teaching-equip', weight: 4 }],
    speaker: [{ catId: 'cat-teaching-equip', weight: 4 }],

    // Sanitation
    dust: [{ catId: 'cat-sanitation', weight: 4, severity: 'LOW' }],
    dirty: [{ catId: 'cat-sanitation', weight: 4 }],
    clean: [{ catId: 'cat-sanitation', weight: 3 }],
    cleaning: [{ catId: 'cat-sanitation', weight: 4 }],
    trash: [{ catId: 'cat-sanitation', weight: 4, severity: 'LOW' }],
    garbage: [{ catId: 'cat-sanitation', weight: 4, severity: 'LOW' }],
    smell: [{ catId: 'cat-sanitation', weight: 4 }],
    odor: [{ catId: 'cat-sanitation', weight: 4 }],

    // Civil & Infrastructure
    chair: [{ catId: 'cat-furniture', weight: 5, severity: 'LOW' }],
    bench: [{ catId: 'cat-furniture', weight: 5, severity: 'LOW' }],
    desk: [{ catId: 'cat-furniture', weight: 5, severity: 'LOW' }],
    table: [{ catId: 'cat-furniture', weight: 4, severity: 'LOW' }],
    door: [{ catId: 'cat-infra-doors', weight: 5 }],
    window: [{ catId: 'cat-infra-doors', weight: 5 }],
    lock: [{ catId: 'cat-infra-doors', weight: 5 }],
    tile: [{ catId: 'cat-infra-doors', weight: 4 }],

    // Safety hazards
    slippery: [{ catId: 'cat-safety', weight: 6, severity: 'HIGH' }],
    slip: [{ catId: 'cat-safety', weight: 5, severity: 'HIGH' }],
    hazard: [{ catId: 'cat-safety', weight: 6, severity: 'CRITICAL' }],
    fire: [{ catId: 'cat-safety', weight: 7, severity: 'CRITICAL' }],
    smoke: [{ catId: 'cat-safety', weight: 7, severity: 'CRITICAL' }],
    railing: [{ catId: 'cat-safety', weight: 5, severity: 'HIGH' }],
    stair: [{ catId: 'cat-safety', weight: 4 }],
  };

  let maxSeverityFound: SeverityLevel = 'LOW';
  const severityRank: Record<SeverityLevel, number> = {
    LOW: 1,
    MEDIUM: 2,
    HIGH: 3,
    CRITICAL: 4,
  };

  // Evaluate words
  for (const [kw, matches] of Object.entries(keywordMap)) {
    if (text.includes(kw)) {
      keywords.push(kw);
      for (const m of matches) {
        categoryScores[m.catId] = (categoryScores[m.catId] || 0) + m.weight;
        if (m.severity && severityRank[m.severity] > severityRank[maxSeverityFound]) {
          maxSeverityFound = m.severity;
        }
      }
    }
  }

  // Boost currently selected category score
  categoryScores[input.selectedCategoryId] = (categoryScores[input.selectedCategoryId] || 0) + 4;

  // Determine top category
  let topCategoryId = input.selectedCategoryId;
  let topScore = 0;
  for (const [catId, score] of Object.entries(categoryScores)) {
    if (score > topScore) {
      topScore = score;
      topCategoryId = catId;
    }
  }

  // Determine severity:
  // Check context words
  let suggestedSeverity: SeverityLevel = maxSeverityFound;
  if (text.includes('urgent') || text.includes('danger') || text.includes('emergency') || text.includes('critical') || text.includes('sparking')) {
    suggestedSeverity = 'HIGH';
  }
  if (text.includes('fire') || text.includes('smoke') || text.includes('electric shock') || text.includes('overheating')) {
    suggestedSeverity = 'CRITICAL';
  }
  if (suggestedSeverity === 'LOW' && (topCategoryId === 'cat-electrical' || topCategoryId === 'cat-network')) {
    suggestedSeverity = 'MEDIUM';
  }

  // 2. Intelligent Routing Engine
  // Rule Resolution (Problem Department != Responsible Department)
  let recommendedTeamId = 'team-it-tech'; // default fallback
  let appliedRuleName = 'Default Fallback';

  // Sort rules by priority descending
  const sortedRules = [...INITIAL_ROUTING_RULES].sort((a, b) => b.priority - a.priority);

  for (const rule of sortedRules) {
    if (!rule.isActive) continue;

    // Check location type match (if rule specifies one)
    if (rule.locationType && rule.locationType !== input.locationType) {
      continue;
    }

    // Check category match
    if (rule.categoryId && rule.categoryId !== topCategoryId) {
      continue;
    }

    // Check severity match (if rule specifies one)
    if (rule.severity && rule.severity !== suggestedSeverity) {
      continue;
    }

    // Rule matched!
    recommendedTeamId = rule.responsibleTeamId;
    appliedRuleName = rule.name;
    break;
  }

  // 3. Duplicate Detection
  const potentialDuplicates: string[] = [];
  if (input.existingTickets && input.existingTickets.length > 0) {
    for (const ticket of input.existingTickets) {
      // If same location and active status
      if (
        ticket.locationName === input.locationName &&
        ticket.status !== 'CLOSED'
      ) {
        // Compare category or keywords
        if (ticket.categoryId === topCategoryId) {
          potentialDuplicates.push(ticket.ticketId);
        } else {
          const tText = `${ticket.title} ${ticket.description}`.toLowerCase();
          const sharedKeywords = keywords.filter((k) => tText.includes(k));
          if (sharedKeywords.length >= 2) {
            potentialDuplicates.push(ticket.ticketId);
          }
        }
      }
    }
  }

  // Resolved team and category names
  const detectedCategoryObj = INITIAL_CATEGORIES.find((c) => c.id === topCategoryId);
  const recommendedTeamObj = INITIAL_RESPONSIBLE_TEAMS.find((t) => t.id === recommendedTeamId);

  // Confidence calculation
  const confidenceScore = Math.min(0.96, Math.max(0.72, 0.65 + topScore * 0.04));

  const reasoning = `AI classified problem under "${detectedCategoryObj?.name || 'General'}" at ${input.locationName} (${input.locationType}). ` +
    `Evaluated urgency level as ${suggestedSeverity}. ` +
    `Routed to "${recommendedTeamObj?.name}" based on rule "${appliedRuleName}" (Problem Department != Responsible Department principle).`;

  return {
    detectedCategory: detectedCategoryObj?.name || 'General',
    suggestedSeverity,
    confidenceScore: Number(confidenceScore.toFixed(2)),
    reasoning,
    recommendedTeamId,
    potentialDuplicates: potentialDuplicates.length > 0 ? potentialDuplicates : undefined,
    keywords,
  };
}
