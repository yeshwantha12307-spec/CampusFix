// ==============================================================================
// CAMPUSFIX AI — INTELLIGENT TRIAGE & ROUTING ENGINE
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import {
  AIAnalysisResult,
  LocationType,
  ProblemCategory,
  ProblemTicket,
  ResponsibleTeam,
  RoutingRule,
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
  categories?: ProblemCategory[];
  responsibleTeams?: ResponsibleTeam[];
  routingRules?: RoutingRule[];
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

  const activeCategories =
    input.categories && input.categories.length > 0
      ? input.categories
      : INITIAL_CATEGORIES;
  const activeTeams =
    input.responsibleTeams && input.responsibleTeams.length > 0
      ? input.responsibleTeams
      : INITIAL_RESPONSIBLE_TEAMS;
  const activeRules =
    input.routingRules && input.routingRules.length > 0
      ? input.routingRules
      : INITIAL_ROUTING_RULES;

  // Map canonical static cat-ids <-> slugs so both DB UUIDs and fallback IDs resolve cleanly
  const staticCatById = new Map(INITIAL_CATEGORIES.map((c) => [c.id, c]));
  const catById = new Map(activeCategories.map((c) => [c.id, c]));
  const catBySlug = new Map(activeCategories.map((c) => [c.slug.toLowerCase(), c]));

  const resolveSlugForCategoryId = (cid?: string | null): string | undefined => {
    if (!cid) return undefined;
    const live = catById.get(cid);
    if (live) return live.slug.toLowerCase();
    const stat = staticCatById.get(cid);
    return stat?.slug.toLowerCase();
  };

  const selectedCategoryObj =
    catById.get(input.selectedCategoryId) ||
    staticCatById.get(input.selectedCategoryId);
  const selectedSlug = selectedCategoryObj?.slug.toLowerCase();
  const normalizedSelectedStaticId =
    (selectedSlug
      ? INITIAL_CATEGORIES.find((c) => c.slug.toLowerCase() === selectedSlug)?.id
      : undefined) || input.selectedCategoryId;

  // Boost currently selected category score
  categoryScores[normalizedSelectedStaticId] =
    (categoryScores[normalizedSelectedStaticId] || 0) + 4;

  // Determine top static category ID
  let topCategoryId = normalizedSelectedStaticId;
  let topScore = 0;
  for (const [catId, score] of Object.entries(categoryScores)) {
    if (score > topScore) {
      topScore = score;
      topCategoryId = catId;
    }
  }

  const topSlug =
    resolveSlugForCategoryId(topCategoryId) || selectedSlug || 'infrastructure-doors';
  const liveTopCategory =
    catBySlug.get(topSlug) || catById.get(topCategoryId) || selectedCategoryObj;
  const resolvedTopCategoryId = liveTopCategory?.id || topCategoryId;

  // Determine severity:
  // Check context words
  let suggestedSeverity: SeverityLevel = maxSeverityFound;
  if (text.includes('urgent') || text.includes('danger') || text.includes('emergency') || text.includes('critical') || text.includes('sparking')) {
    suggestedSeverity = 'HIGH';
  }
  if (text.includes('fire') || text.includes('smoke') || text.includes('electric shock') || text.includes('overheating')) {
    suggestedSeverity = 'CRITICAL';
  }
  if (suggestedSeverity === 'LOW' && (topSlug === 'electrical' || topSlug === 'network')) {
    suggestedSeverity = 'MEDIUM';
  }

  // 2. Intelligent Routing Engine
  // Rule Resolution (Problem Department != Responsible Department)
  const fallbackTeam =
    activeTeams.find((t) => t.code === 'IT_TECH') ||
    activeTeams[0] ||
    INITIAL_RESPONSIBLE_TEAMS[0];
  let recommendedTeamId = fallbackTeam.id;
  let appliedRuleName = 'Default Fallback';

  // Sort active routing rules by priority descending, preferring specific location/category rules
  const sortedRules = [...activeRules].sort((a, b) => b.priority - a.priority);

  for (const rule of sortedRules) {
    if (!rule.isActive) continue;

    // Check location type match (if rule specifies one)
    if (rule.locationType && rule.locationType !== input.locationType) {
      continue;
    }

    // Check category match by live UUID, static ID, or canonical slug
    if (rule.categoryId) {
      const ruleSlug =
        (rule.categorySlug ? rule.categorySlug.toLowerCase() : undefined) ||
        resolveSlugForCategoryId(rule.categoryId);
      const idMatched =
        rule.categoryId === resolvedTopCategoryId ||
        rule.categoryId === input.selectedCategoryId ||
        rule.categoryId === topCategoryId;
      const slugMatched = Boolean(ruleSlug && ruleSlug === topSlug);
      if (!idMatched && !slugMatched) {
        continue;
      }
    }

    // Check severity match (if rule specifies one)
    if (rule.severity && rule.severity !== suggestedSeverity) {
      continue;
    }

    // Resolve team in activeTeams by ID, code, or name
    const staticRuleTeam = INITIAL_RESPONSIBLE_TEAMS.find(
      (t) => t.id === rule.responsibleTeamId
    );
    const matchedTeam =
      activeTeams.find(
        (t) =>
          t.id === rule.responsibleTeamId ||
          (rule.teamCode && t.code.toLowerCase() === rule.teamCode.toLowerCase()) ||
          (staticRuleTeam &&
            t.code.toLowerCase() === staticRuleTeam.code.toLowerCase())
      ) || fallbackTeam;

    // Rule matched!
    recommendedTeamId = matchedTeam.id;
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
        ticket.status !== 'CLOSED' &&
        ticket.status !== 'CONFIRMED'
      ) {
        // Compare category or keywords
        if (
          ticket.categoryId === resolvedTopCategoryId ||
          ticket.categoryId === topCategoryId
        ) {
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
  const detectedCategoryObj =
    liveTopCategory || INITIAL_CATEGORIES.find((c) => c.id === topCategoryId);
  const recommendedTeamObj =
    activeTeams.find((t) => t.id === recommendedTeamId) ||
    INITIAL_RESPONSIBLE_TEAMS.find((t) => t.id === recommendedTeamId) ||
    fallbackTeam;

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
    recommendedTeamId: recommendedTeamObj.id,
    recommendedTeamName: recommendedTeamObj.name,
    potentialDuplicates: potentialDuplicates.length > 0 ? potentialDuplicates : undefined,
    keywords,
  };
}
