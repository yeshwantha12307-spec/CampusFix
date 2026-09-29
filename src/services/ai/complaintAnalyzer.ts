import { AIAnalysisResult, Category, ComplaintLocation, Complaint } from '../../types';
import { calculateSmartPriority } from './priorityEngine';
import { routeComplaintToDepartment } from './routingEngine';
import { analyzeEvidenceImage } from './imageAnalyzer';
import { detectDuplicateComplaint } from './duplicateDetector';

interface CategoryRule {
  category: Category;
  keywords: string[];
  subCategories: string[];
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    category: 'Network',
    keywords: ['wifi', 'wi-fi', 'internet', 'network', 'router', 'ethernet', 'lan', 'connectivity', 'dns', 'bandwidth', 'portal', 'moodle', 'access point'],
    subCategories: ['Wi-Fi Access Point', 'Wired Ethernet', 'DNS/Authentication', 'Switch Failure'],
  },
  {
    category: 'Electrical',
    keywords: ['fan', 'light', 'tube light', 'bulb', 'switch', 'socket', 'plug', 'electricity', 'power', 'short circuit', 'spark', 'blackout', 'ac', 'air conditioner', 'wiring', 'mcb'],
    subCategories: ['Ceiling Fan', 'Lighting Fixture', 'Switchboard / Socket', 'Air Conditioning', 'Power Supply / Breaker'],
  },
  {
    category: 'Plumbing',
    keywords: ['water', 'leakage', 'leak', 'tap', 'faucet', 'sink', 'basin', 'bathroom', 'washroom', 'toilet', 'flush', 'pipe', 'drainage', 'sewer', 'overflow', 'drinking water', 'geyser'],
    subCategories: ['Pipe Rupture / Leak', 'Faucet / Tap Defect', 'Drainage Blockage', 'Water Cooler / Purifier', 'Hostel Geyser'],
  },
  {
    category: 'Sanitation',
    keywords: ['clean', 'cleaning', 'garbage', 'dustbin', 'trash', 'waste', 'smell', 'odor', 'hygiene', 'unclean', 'sweeping', 'pest', 'cockroach', 'insects', 'dirty', 'spill'],
    subCategories: ['Waste Bin Overflow', 'Classroom Cleaning', 'Washroom Sanitation', 'Pest Control', 'Common Area Sweeping'],
  },
  {
    category: 'Furniture',
    keywords: ['desk', 'bench', 'chair', 'table', 'podium', 'board', 'blackboard', 'whiteboard', 'door', 'lock', 'handle'],
    subCategories: ['Student Desk / Bench', 'Faculty Chair', 'Whiteboard / Blackboard', 'Classroom Door Hardware'],
  },
  {
    category: 'Civil Works',
    keywords: ['crack', 'wall', 'paint', 'tiles', 'pavement', 'road', 'roof', 'waterproofing', 'staircase', 'handrail', 'plaster'],
    subCategories: ['Wall Crack / Masonry', 'Tile Damage', 'Road / Pavement Repair', 'Staircase / Handrail', 'Roof Seepage'],
  },
  {
    category: 'Laboratory',
    keywords: ['lab', 'computer', 'pc', 'monitor', 'keyboard', 'mouse', 'equipment', 'oscilloscope', 'machine', 'microscope', 'multimeter', 'workstation', 'projector', 'smartboard'],
    subCategories: ['Digital Projector', 'Lab Workstation / PC', 'Measurement Instrument', 'Lab Power Bench'],
  },
  {
    category: 'Hostel',
    keywords: ['hostel', 'room', 'bed', 'mess', 'warden', 'curfew', 'cot', 'mattress', 'almirah', 'cupboard', 'hostel gate', 'dining hall'],
    subCategories: ['Hostel Room Furniture', 'Mess / Dining Facility', 'Hostel Water Supply', 'Hostel Security / Entry'],
  },
  {
    category: 'Transport',
    keywords: ['bus', 'shuttle', 'transport', 'driver', 'route', 'van', 'vehicle', 'commute', 'pickup', 'bus stop'],
    subCategories: ['Bus Route Delay', 'Vehicle Maintenance', 'Bus Pass / Fleet Service'],
  },
  {
    category: 'Security',
    keywords: ['security', 'gate', 'guard', 'theft', 'stolen', 'cctv', 'camera', 'trespass', 'id card', 'lost', 'found', 'unauthorized', 'parking security'],
    subCategories: ['CCTV Coverage', 'Campus Gate Access', 'Theft / Loss Report', 'Night Patrol Requirement'],
  },
  {
    category: 'Infrastructure',
    keywords: ['lift', 'elevator', 'door', 'window', 'glass', 'partition', 'shutter', 'ceiling', 'walkway'],
    subCategories: ['Elevator Maintenance', 'Window Glass Replacement', 'Partition / Structural Enclosure'],
  },
];

export async function analyzeCampusComplaint(
  title: string,
  description: string,
  location: ComplaintLocation,
  imageUrl?: string,
  existingComplaints: Complaint[] = []
): Promise<AIAnalysisResult> {
  // Simulate AI model latency
  await new Promise((resolve) => setTimeout(resolve, 600));

  const textLower = `${title} ${description}`.toLowerCase();

  // 1. Detect Category & Sub-Category
  let detectedCategory: Category = 'Infrastructure';
  let detectedSubCategory = 'General Maintenance';
  let maxScore = 0;

  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (textLower.includes(kw)) {
        score += kw.length > 5 ? 2.5 : 1.5;
      }
    }
    if (score > maxScore) {
      maxScore = score;
      detectedCategory = rule.category;
      detectedSubCategory = rule.subCategories[0] || 'General Maintenance';
    }
  }

  // 2. Vision Analysis if image is attached
  const vision = imageUrl ? await analyzeEvidenceImage(imageUrl, textLower) : null;
  if (vision && vision.categoryHint && maxScore < 3) {
    detectedCategory = vision.categoryHint as Category;
  }

  // 3. Smart Priority Calculation
  const priorityEval = calculateSmartPriority(title, description, detectedCategory, location);

  // 4. Dynamic Department Routing
  const routing = routeComplaintToDepartment(detectedCategory, title, description, location);

  // 5. Duplicate Detection
  const duplicateCheck = detectDuplicateComplaint(
    {
      title,
      description,
      category: detectedCategory,
      location,
    },
    existingComplaints
  );

  // 6. Keywords
  const extractedKeywords = Array.from(
    new Set(
      textLower
        .replace(/[^\w\s]/g, '')
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 6)
    )
  );

  // 7. Sentiment
  const sentiment = priorityEval.priority === 'Critical'
    ? 'Urgent'
    : textLower.includes('delay') || textLower.includes('not working') || textLower.includes('broken')
    ? 'Frustrated'
    : textLower.includes('leak') || textLower.includes('wobbl')
    ? 'Concerning'
    : 'Neutral';

  // 8. Actionable Summary & Recommendation
  let summary = `${detectedCategory} issue detected at ${location.building}, ${location.room}. Priority evaluated as ${priorityEval.priority} (${priorityEval.reasoning})`;
  let recommendation = `Dispatch duty technician from ${routing.department}. Prioritize inspection within ${priorityEval.suggestedSlaHours} hours to comply with campus SLA.`;

  if (priorityEval.isSafetyHazard) {
    recommendation = `CRITICAL HAZARD: Immediately isolate the electrical/fluid circuit at ${location.room} and cordon off the area until senior technician arrives.`;
  } else if (vision?.visualSummary) {
    summary += ` Visual evidence verified: ${vision.visualSummary}`;
  }

  return {
    category: detectedCategory,
    subCategory: detectedSubCategory,
    department: routing.department,
    priority: priorityEval.priority,
    severity: priorityEval.severity,
    confidence: Math.min(Math.max(88 + Math.round(maxScore * 1.5), 85), 98),
    sentiment,
    summary,
    recommendation,
    extractedKeywords,
    suggestedSlaHours: priorityEval.suggestedSlaHours,
    hasVisualEvidence: Boolean(imageUrl),
    visualEvidenceSummary: vision?.visualSummary,
    detectedProblem: title,
    possibleDuplicateId: duplicateCheck.hasDuplicate ? duplicateCheck.matchedComplaint?.id : undefined,
    duplicateScore: duplicateCheck.duplicateScore,
  };
}
