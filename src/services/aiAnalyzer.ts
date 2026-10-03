import { AIAnalysisResult, Category, Department, Priority, RoutingRule } from '../types';
import { classifyIssue } from './routing/issueClassifier';
import { evaluateSmartPriority } from './routing/priorityEngine';
import { routeComplaint, DEFAULT_MAMCET_ROUTING_RULES } from './routing/routingEngine';



/**
 * Intelligent AI Analyzer function
 * Evaluates campus complaint title, description, location metadata, and reporter department
 * Uses Cross-Department Routing Engine: Reported Department != Responsible Department
 * Returns categorized, prioritized routing with AI summary, action plan, and cross-department routing explanation.
 */
export async function analyzeComplaint(
  title: string,
  description: string,
  location?: { campus?: string; building?: string; floor?: string; room?: string },
  imageUrl?: string,
  reporterDepartment?: string,
  configuredRules?: RoutingRule[],
  reporterYear?: string
): Promise<AIAnalysisResult> {
  // Simulate AI model inference latency (for realistic demo animation)
  await new Promise((resolve) => setTimeout(resolve, 600));

  const hasImage = Boolean(imageUrl && imageUrl.trim().length > 0);

  // 1. Multilingual Semantic & Visual Classification
  const classification = classifyIssue(title, description, imageUrl, {
    building: location?.building,
    room: location?.room,
  });

  // 2. Smart Priority & Multi-Hazard Evaluation
  const priorityEval = evaluateSmartPriority(
    title,
    description,
    classification.category,
    { building: location?.building, room: location?.room }
  );

  // 3. Intelligent IT Responsibility Routing
  const routing = routeComplaint(
    classification,
    priorityEval,
    {
      building: location?.building || 'Information Technology Block',
      floor: location?.floor,
      room: location?.room,
    },
    reporterDepartment || 'IT',
    configuredRules || DEFAULT_MAMCET_ROUTING_RULES,
    reporterYear as any,
    { title, description }
  );

  // 4. Summaries & Recommendations
  const locStr = location?.building ? ` at ${location.building}${location.room ? ` (${location.room})` : ''}` : '';
  const photoNote = hasImage ? ' Photographic evidence attached directly verifies the physical defect.' : '';

  let summary = `${classification.detectedProblem} reported${locStr}.${photoNote}`;
  let recommendation = `Assigned to ${routing.responsibleStaffName} (${routing.responsibleStaffRole}). Targeted SLA: ${routing.suggestedSlaHours} hours.`;

  if (priorityEval.isMultiHazard) {
    summary = `CRITICAL MULTI-HAZARD: Water leak in immediate contact with electrical infrastructure${locStr}. Extreme safety risk.`;
    recommendation = `IMMEDIATE ACTION: Emergency electrical isolation and priority technician dispatch.`;
  } else if (priorityEval.isSafetyHazard) {
    recommendation = `CRITICAL HAZARD: Immediately isolate circuit at ${location?.room || 'area'} and alert ${routing.responsibleStaffName}.`;
  }

  return {
    category: classification.category,
    subCategory: classification.subCategory,
    department: routing.responsibleDepartment as Department, // backwards compatibility
    
    // Cross-Department & Responsibility Core Fields
    reportedDepartment: routing.reportedDepartment,
    responsibleDepartment: routing.responsibleDepartment,
    responsibleTeam: routing.responsibleTeam,
    responsibleStaffName: routing.responsibleStaffName,
    responsibleStaffRole: routing.responsibleStaffRole,
    assignedTime: routing.assignedTime,
    reporterYear,
    isCrossDepartment: routing.isCrossDepartment,
    routingReasoning: routing.reasoningSummary,
    routingRuleMatched: routing.ruleMatched,
    collaboratingDepartments: undefined,

    priority: routing.priority,
    severity: routing.severity,
    confidence: routing.confidence,
    sentiment: classification.sentiment,
    summary,
    recommendation,
    detectedProblem: classification.detectedProblem,
    hasVisualEvidence: hasImage,
    visualEvidenceSummary: classification.visualEvidenceSummary,
    extractedKeywords: classification.detectedKeywords.length > 0 ? classification.detectedKeywords : ['campus facility', 'infrastructure'],
    suggestedSlaHours: routing.suggestedSlaHours,
  };
}
