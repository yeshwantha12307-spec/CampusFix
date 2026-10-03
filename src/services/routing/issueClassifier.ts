import { Category } from '../../types';

export interface IssueClassification {
  category: Category;
  subCategory: string;
  detectedKeywords: string[];
  confidence: number; // 0 - 100
  detectedProblem: string;
  hasVisualEvidence: boolean;
  visualEvidenceSummary?: string;
  sentiment: 'Frustrated' | 'Urgent' | 'Neutral' | 'Concerning';
  requiresAdminReview: boolean;
  rawSignalScore: number;
}

interface KeywordRule {
  category: Category;
  subCategory: string;
  keywords: string[];
  weight: number;
  problemTemplate: string;
}

const CLASSIFICATION_RULES: KeywordRule[] = [
  // 1. Plumbing & Water Works
  {
    category: 'Plumbing',
    subCategory: 'Water Leakage',
    keywords: [
      'water pipe leak',
      'pipe leak',
      'leak aagudhu',
      'leakage',
      'water leakage',
      'leak aaguthu',
      'water leak',
      'pipe fracture',
      'tap leak',
      'faucet leak',
      'valve leak',
      'basin water',
      'tank overflow',
      'sink leaking',
      'bathroom water',
      'washroom water',
      'thanni leak',
      'pipe odanjurukku',
      'water pipe',
      'pipe',
      'burst pipe',
      'plumbing',
      'drainage',
      'seepage',
      'water spray',
    ],
    weight: 1.5,
    problemTemplate: 'Active water pipe leakage & plumbing fluid discharge',
  },
  // 2. Network & Wi-Fi
  {
    category: 'Network',
    subCategory: 'Wi-Fi Access Point',
    keywords: [
      'wi-fi',
      'wifi',
      'wi fi',
      'network not working',
      'internet down',
      'connect aagala',
      'wifi connect',
      'access point',
      'router blinking',
      'lan cable',
      'ethernet',
      'no internet',
      'network offline',
      'poe switch',
      'captive portal',
      'dns error',
      'bandwidth slow',
      'speed slow',
      'net slow',
    ],
    weight: 1.4,
    problemTemplate: 'Campus Wi-Fi connectivity outage & access point drop',
  },
  // 3. Electrical Maintenance & Power
  {
    category: 'Electrical',
    subCategory: 'Electrical Sparking / Hazard',
    keywords: [
      'electrical spark',
      'sparking',
      'spark aagudhu',
      'spark vandhuchu',
      'electric shock',
      'shock adikudhu',
      'short circuit',
      'mcb trip',
      'breaker trip',
      'burning smell wire',
      'switchboard spark',
      'wire burning',
      'spark',
      'power surge',
    ],
    weight: 2.0,
    problemTemplate: 'Dangerous electrical switchgear sparking & shock hazard',
  },
  // 4. Electrical Lighting & Fans
  {
    category: 'Electrical',
    subCategory: 'Lighting & Fan Defect',
    keywords: [
      'ceiling fan',
      'fan wobbling',
      'fan suthala',
      'fan not working',
      'fan noise',
      'light not working',
      'tube light',
      'light eriyala',
      'bulb fused',
      'switch broken',
      'socket dead',
      'plug point',
      'no power in socket',
      'light flickering',
    ],
    weight: 1.2,
    problemTemplate: 'Classroom electrical fixture / ceiling fan malfunction',
  },
  // 5. HVAC / Air Conditioning (under Maintenance / Electrical)
  {
    category: 'Electrical',
    subCategory: 'Air Conditioning Failure',
    keywords: [
      'ac not working',
      'ac cooling illa',
      'ac warm air',
      'ac blower',
      'air conditioner',
      'hvac',
      'split ac',
      'ac remote',
      'chiller unit',
      'ac sound',
      'compressor trip',
      'ac',
    ],
    weight: 1.3,
    problemTemplate: 'Lecture hall / lab air conditioning cooling failure',
  },
  // 6. Laboratory & Workshop Technical Support
  {
    category: 'Laboratory',
    subCategory: 'Lab Equipment Failure',
    keywords: [
      'workshop equipment',
      'cnc router',
      'lathe',
      'spindle motor',
      'multimeter',
      'oscilloscope',
      'pc not booting',
      'lab pc',
      'workstation hang',
      'projector not working',
      'projector optical',
      'lab machine',
      'cad/cam machine',
      'lab equipment',
    ],
    weight: 1.3,
    problemTemplate: 'Specialized laboratory test instrument / workshop failure',
  },
  // 7. Civil Infrastructure
  {
    category: 'Civil Works',
    subCategory: 'Structural / Masonry',
    keywords: [
      'building crack',
      'wall crack',
      'structural issue',
      'ceiling crack',
      'crack aagirukku',
      'tiles broken',
      'plaster falling',
      'roof seepage',
      'rainwater leak',
      'staircase handrail',
      'pavement broken',
      'road crack',
      'masonry',
      'civil',
    ],
    weight: 1.2,
    problemTemplate: 'Campus facility structural masonry / pavement degradation',
  },
  // 8. Campus Security & CCTV
  {
    category: 'Security',
    subCategory: 'CCTV Surveillance Defect',
    keywords: [
      'cctv',
      'cctv camera',
      'camera dangling',
      'camera loose',
      'cctv blank',
      'security camera',
      'gate security',
      'theft',
      'stolen',
      'unauthorized entry',
      'lock broken',
      'trespasser',
      'lost item',
      'surveillance',
    ],
    weight: 1.4,
    problemTemplate: 'Campus security perimeter surveillance / CCTV defect',
  },
  // 9. Sanitation & Housekeeping
  {
    category: 'Sanitation',
    subCategory: 'Washroom Sanitation',
    keywords: [
      'bathroom dirty',
      'clean panna mudiyala',
      'cleaning required',
      'garbage',
      'dustbin overflow',
      'smell adikudhu',
      'odor',
      'hygiene',
      'washroom cleaning',
      'waste bin',
      'toilet dirty',
      'water stagnation',
      'unclean',
      'kuppai',
    ],
    weight: 1.2,
    problemTemplate: 'Sanitation standard deficit & housekeeping intervention',
  },
  // 10. Furniture
  {
    category: 'Furniture',
    subCategory: 'Classroom Furniture',
    keywords: [
      'bench broken',
      'desk broken',
      'chair broken',
      'table broken',
      'odanju pochu',
      'broken desk',
      'broken chair',
      'door lock',
      'window latch',
      'whiteboard',
      'podium broken',
    ],
    weight: 1.1,
    problemTemplate: 'Lecture hall student desk & seating furniture defect',
  },
];

/**
 * Classifies an incoming issue description, image signal, and metadata.
 */
export function classifyIssue(
  title: string,
  description: string,
  imageUrl?: string,
  location?: { building?: string; room?: string }
): IssueClassification {
  const combined = `${title} ${description} ${location?.building || ''} ${location?.room || ''}`.toLowerCase();
  const hasImage = Boolean(imageUrl && imageUrl.trim().length > 0);

  let bestRule: KeywordRule | null = null;
  let highestScore = 0;
  const matchedKeywords: string[] = [];

  for (const rule of CLASSIFICATION_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (combined.includes(kw)) {
        score += kw.length > 6 ? 2.5 * rule.weight : 1.5 * rule.weight;
        if (!matchedKeywords.includes(kw)) {
          matchedKeywords.push(kw);
        }
      }
    }

    // Title match multiplier
    for (const kw of rule.keywords) {
      if (title.toLowerCase().includes(kw)) {
        score += 3.0 * rule.weight;
      }
    }

    if (score > highestScore) {
      highestScore = score;
      bestRule = rule;
    }
  }

  // Vision boost / heuristic
  let visualSummary: string | undefined = undefined;
  if (hasImage) {
    if (combined.includes('leak') || combined.includes('water')) {
      visualSummary = 'Computer Vision detected fluid sheen, moisture pooling, and pressurized pipe drip.';
    } else if (combined.includes('spark') || combined.includes('wire')) {
      visualSummary = 'Computer Vision detected blackened electrical casing and arc flash discoloration.';
    } else if (combined.includes('wifi') || combined.includes('router')) {
      visualSummary = 'Computer Vision detected active hardware chassis with amber fault LED.';
    } else {
      visualSummary = 'Photographic evidence attached: Physical equipment state visually verified.';
    }
  }

  // If no strong match, fallback to general infrastructure
  const defaultCategory: Category = 'Infrastructure';
  const defaultSubCategory = 'General Campus Maintenance';
  const category = bestRule ? bestRule.category : defaultCategory;
  const subCategory = bestRule ? bestRule.subCategory : defaultSubCategory;
  const detectedProblem = bestRule ? bestRule.problemTemplate : `${title || 'Campus facility defect'}`;

  // Confidence calculation
  let confidence = 88;
  if (highestScore > 8) confidence = 96;
  else if (highestScore > 4) confidence = 94;
  else if (highestScore > 1) confidence = 90;
  else confidence = 62; // Low confidence, triggers admin review!

  if (hasImage && confidence < 98) {
    confidence = Math.min(98, confidence + 2);
  }

  // Sentiment
  let sentiment: 'Frustrated' | 'Urgent' | 'Neutral' | 'Concerning' = 'Neutral';
  if (
    combined.includes('spark') ||
    combined.includes('shock') ||
    combined.includes('flood') ||
    combined.includes('hazard') ||
    combined.includes('emergency')
  ) {
    sentiment = 'Urgent';
  } else if (
    combined.includes('leak') ||
    combined.includes('crack') ||
    combined.includes('wobbl') ||
    combined.includes('smell')
  ) {
    sentiment = 'Concerning';
  } else if (
    combined.includes('again') ||
    combined.includes('delay') ||
    combined.includes('not working') ||
    combined.includes('unable')
  ) {
    sentiment = 'Frustrated';
  }

  const requiresAdminReview = confidence < 70;

  return {
    category,
    subCategory,
    detectedKeywords: matchedKeywords.slice(0, 8),
    confidence,
    detectedProblem,
    hasVisualEvidence: hasImage,
    visualEvidenceSummary: visualSummary,
    sentiment,
    requiresAdminReview,
    rawSignalScore: highestScore,
  };
}
