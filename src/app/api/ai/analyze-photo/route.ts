// ==============================================================================
// CAMPUSFIX AI — MULTIMODAL PHOTO INSPECTION & AUTO-FILL API
// Uses Gemini Vision (gemini-2.5-flash) when GEMINI_API_KEY / GOOGLE_API_KEY is
// configured, with a deterministic contextual heuristic fallback for zero-downtime
// reliability in local, demo, and production environments.
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { analyzeProblemReport } from '@/lib/ai';
import { INITIAL_CATEGORIES } from '@/lib/constants';
import { LocationType, SeverityLevel } from '@/types';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const VALID_SEVERITIES = new Set<SeverityLevel>(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
const VALID_SLUGS = new Set(INITIAL_CATEGORIES.map((c) => c.slug));
const SEVERITY_RANK: Record<SeverityLevel, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

type IssueDomain =
  | 'safety'
  | 'electrical'
  | 'water'
  | 'computer'
  | 'network'
  | 'teaching'
  | 'sanitation'
  | 'furniture'
  | 'infrastructure';

export interface PhotoAnalysisPayload {
  title: string;
  description: string;
  suggestedCategorySlug: string;
  suggestedSeverity: SeverityLevel;
  confidence: number;
  analysisNotes: string;
  provider: 'gemini' | 'heuristic';
}

interface PhotoAnalysisContext {
  fileName: string;
  locationName: string;
  locationType: LocationType;
  floorName: string;
  categoryName: string;
  categorySlug: string;
  assetName: string;
}

interface ContextHints {
  cleanFileName: string;
  domain: IssueDomain;
  matchedCategory: (typeof INITIAL_CATEGORIES)[number];
  hasElectricalHazardKeyword: boolean;
  hasWaterHazardKeyword: boolean;
  hasSafetyHazardKeyword: boolean;
  hasOutageOrCriticalKeyword: boolean;
  mentionsFan: boolean;
  mentionsLight: boolean;
  mentionsSwitchOrPower: boolean;
  mentionsTapOrSink: boolean;
}

function normalizeSeverity(raw: unknown, fallback: SeverityLevel = 'MEDIUM'): SeverityLevel {
  if (typeof raw === 'string') {
    const upper = raw.trim().toUpperCase() as SeverityLevel;
    if (VALID_SEVERITIES.has(upper)) return upper;
  }
  return fallback;
}

function maxSeverity(a: SeverityLevel, b: SeverityLevel): SeverityLevel {
  return SEVERITY_RANK[a] >= SEVERITY_RANK[b] ? a : b;
}

function normalizeCategorySlug(raw: unknown, fallback: string): string {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (VALID_SLUGS.has(clean)) return clean;
  }
  return VALID_SLUGS.has(fallback) ? fallback : 'infrastructure-doors';
}

function resolveCategoryAndDomain(
  categorySlug: string,
  categoryName: string,
  assetName: string,
  cleanFileName: string
): { domain: IssueDomain; matchedCategory: (typeof INITIAL_CATEGORIES)[number] } {
  const catText = `${categorySlug} ${categoryName}`.toLowerCase().trim();
  const assetText = assetName.toLowerCase();
  const fileText = cleanFileName.toLowerCase();

  const findCategory = (slug: string) =>
    INITIAL_CATEGORIES.find((c) => c.slug === slug) || INITIAL_CATEGORIES[0];

  // 1. Prioritize explicit user-selected category (by slug, exact name, or aliases)
  if (catText) {
    if (/(electric|lighting|light|power|fan|switchboard|mcb|voltage|wiring)/.test(catText)) {
      return { domain: 'electrical', matchedCategory: findCategory('electrical') };
    }
    if (/(water|plumb|tap|pipe|drain|washbasin|sink|toilet|flush)/.test(catText)) {
      return { domain: 'water', matchedCategory: findCategory('water-plumbing') };
    }
    if (/(safety|security|hazard|emergency|fire|shock)/.test(catText)) {
      return { domain: 'safety', matchedCategory: findCategory('safety-security') };
    }
    if (/(network|internet|wifi|wi-fi|lan|ethernet|router)/.test(catText)) {
      return { domain: 'network', matchedCategory: findCategory('network') };
    }
    if (/(computer|peripheral|workstation|desktop|pc|it\s*&\s*network|hardware)/.test(catText)) {
      return { domain: 'computer', matchedCategory: findCategory('computer') };
    }
    if (/(teaching|projector|av|smart\s*board|audio|podium)/.test(catText)) {
      return { domain: 'teaching', matchedCategory: findCategory('teaching-equipment') };
    }
    if (/(clean|sanit|housekeep|hygiene|waste|trash|mop|odor)/.test(catText)) {
      return { domain: 'sanitation', matchedCategory: findCategory('cleaning-sanitation') };
    }
    if (/(furniture|fixture|chair|desk|bench|table)/.test(catText)) {
      return { domain: 'furniture', matchedCategory: findCategory('furniture-fixtures') };
    }
    if (/(door|window|infra|civil|building|rail|tile|wall)/.test(catText)) {
      return { domain: 'infrastructure', matchedCategory: findCategory('infrastructure-doors') };
    }
  }

  // 2. Next prioritize registered assetName context (before civil regexes!)
  if (assetText) {
    if (/(fan|light|tube|led|lamp|bulb|switch|mcb|ups|power|socket|electrical|db\s*panel|inverter)/.test(assetText)) {
      return { domain: 'electrical', matchedCategory: findCategory('electrical') };
    }
    if (/(tap|pipe|basin|sink|water|cooler|dispenser|flush|drain|plumber)/.test(assetText)) {
      return { domain: 'water', matchedCategory: findCategory('water-plumbing') };
    }
    if (/(router|switch|access\s*point|ap\b|wifi|lan|ethernet|rack)/.test(assetText)) {
      return { domain: 'network', matchedCategory: findCategory('network') };
    }
    if (/(pc|computer|workstation|system|node|monitor|desktop|cpu|server|keyboard|mouse|printer)/.test(assetText)) {
      return { domain: 'computer', matchedCategory: findCategory('computer') };
    }
    if (/(projector|smart\s*board|speaker|mic|audio|hdmi|display\s*board|screen)/.test(assetText)) {
      return { domain: 'teaching', matchedCategory: findCategory('teaching-equipment') };
    }
    if (/(chair|bench|desk|table|podium|cupboard|almirah)/.test(assetText)) {
      return { domain: 'furniture', matchedCategory: findCategory('furniture-fixtures') };
    }
  }

  // 3. Check descriptive photo filename tokens before generic structural fallback
  if (/(spark|burn|shock|mcb|trip|short.?circuit|wire|socket|switchboard|fan|light|bulb|tubelight|power)/.test(fileText)) {
    return { domain: 'electrical', matchedCategory: findCategory('electrical') };
  }
  if (/(leak|pipe|tap|water|drain|overflow|sink|basin|flush|flood)/.test(fileText)) {
    return { domain: 'water', matchedCategory: findCategory('water-plumbing') };
  }
  if (/(fire|smoke|exposed|hazard|railing|slippery|danger)/.test(fileText)) {
    return { domain: 'safety', matchedCategory: findCategory('safety-security') };
  }
  if (/(wifi|lan|ethernet|router|network|cabl)/.test(fileText)) {
    return { domain: 'network', matchedCategory: findCategory('network') };
  }
  if (/(monitor|screen|pc|cpu|computer|boot|keyboard|mouse|hardware)/.test(fileText)) {
    return { domain: 'computer', matchedCategory: findCategory('computer') };
  }
  if (/(projector|hdmi|vga|speaker|mic|smartboard)/.test(fileText)) {
    return { domain: 'teaching', matchedCategory: findCategory('teaching-equipment') };
  }
  if (/(dirty|trash|garbage|smell|odor|clean|sanit|hygiene|spill)/.test(fileText)) {
    return { domain: 'sanitation', matchedCategory: findCategory('cleaning-sanitation') };
  }
  if (/(chair|bench|desk|table|furniture)/.test(fileText)) {
    return { domain: 'furniture', matchedCategory: findCategory('furniture-fixtures') };
  }

  return { domain: 'infrastructure', matchedCategory: findCategory('infrastructure-doors') };
}

function extractContextHints(context: PhotoAnalysisContext): ContextHints {
  const cleanFileName = context.fileName
    .replace(/\.[^.]+$/, '')
    .replace(/^(img|dsc|photo|image|screenshot|pxl|vid)[_-]*/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\d{6,}/g, '')
    .trim();

  const { domain, matchedCategory } = resolveCategoryAndDomain(
    context.categorySlug,
    context.categoryName,
    context.assetName,
    cleanFileName
  );

  const combinedText =
    `${cleanFileName} ${context.categoryName} ${context.assetName}`.toLowerCase();

  return {
    cleanFileName,
    domain,
    matchedCategory,
    hasElectricalHazardKeyword:
      /(spark|burn|charred|smoke|shock|exposed|live\s*wire|short.?circuit|mcb|trip|breaker|flicker|arc)/.test(
        combinedText
      ),
    hasWaterHazardKeyword:
      /(leak|burst|overflow|flood|no\s*water|blocked|clog|pool|seep|drip|damage)/.test(
        combinedText
      ),
    hasSafetyHazardKeyword:
      /(fire|smoke|exposed|high.?voltage|shock|collapse|slippery|broken\s*glass|hazard)/.test(
        combinedText
      ),
    hasOutageOrCriticalKeyword:
      /(down|outage|dead|not\s*working|no\s*power|off|broken|fail|urgent|critical)/.test(
        combinedText
      ),
    mentionsFan: /\bfan(s)?\b|ceiling\s*fan/.test(combinedText),
    mentionsLight: /(light|lighting|lamp|tubelight|led|bulb)/.test(combinedText),
    mentionsSwitchOrPower: /(switch|socket|mcb|breaker|wiring|power|ups|bank)/.test(combinedText),
    mentionsTapOrSink: /(tap|faucet|basin|sink|pipe|flush|drain)/.test(combinedText),
  };
}

function buildFallbackAnalysis(context: PhotoAnalysisContext): PhotoAnalysisPayload {
  const hints = extractContextHints(context);
  const locationLabel = context.locationName || 'IT Block Zone';
  const floorSuffix = context.floorName ? ` (${context.floorName})` : '';
  const assetLabel = context.assetName.trim();
  const catLabel = context.categoryName.trim() || hints.matchedCategory.name;

  let detectedTitle = '';
  let detectedDetail = '';
  let domainBaselineSeverity: SeverityLevel = 'MEDIUM';

  switch (hints.domain) {
    case 'electrical': {
      domainBaselineSeverity =
        hints.hasElectricalHazardKeyword ||
        context.locationType === 'SERVER_ROOM' ||
        context.locationType === 'LAB'
          ? 'HIGH'
          : 'MEDIUM';

      if (hints.hasElectricalHazardKeyword) {
        detectedTitle = `Electrical hazard${assetLabel ? ` at ${assetLabel}` : ''} in ${locationLabel}`;
        detectedDetail = `Uploaded evidence from ${locationLabel}${floorSuffix}${assetLabel ? ` involving ${assetLabel}` : ''} indicates a potentially unsafe electrical fault, wiring defect, or circuit trip. Immediate Electrical Maintenance inspection is required before continued use.`;
        domainBaselineSeverity = 'HIGH';
      } else if (hints.mentionsFan && hints.mentionsLight) {
        detectedTitle = `${assetLabel || 'Ceiling fans & lighting bank'} fault in ${locationLabel}`;
        detectedDetail = `Photo evidence from ${locationLabel}${floorSuffix} indicates an electrical malfunction affecting ${assetLabel || 'ceiling fans and lighting fixtures'} (${catLabel}). Electrical Maintenance inspection and regulator/fixture repair are needed.`;
      } else if (hints.mentionsFan) {
        detectedTitle = `Ceiling fan malfunction${assetLabel ? ` (${assetLabel})` : ''} in ${locationLabel}`;
        detectedDetail = `Uploaded photo from ${locationLabel}${floorSuffix} documents a non-operational, imbalanced, or noisy ceiling fan unit under ${catLabel}. Electrical team inspection of the fan motor, capacitor, and regulator is required.`;
      } else if (hints.mentionsLight) {
        detectedTitle = `Lighting fixture failure${assetLabel ? ` (${assetLabel})` : ''} in ${locationLabel}`;
        detectedDetail = `Visual evidence from ${locationLabel}${floorSuffix} shows damaged, dim, or non-working illumination on ${assetLabel || 'lighting fixtures'}. Electrical Maintenance replacement or ballast inspection is required.`;
      } else {
        detectedTitle = `${catLabel} issue${assetLabel ? ` on ${assetLabel}` : ''} in ${locationLabel}`;
        detectedDetail = `Photographic evidence from ${locationLabel}${floorSuffix}${assetLabel ? ` for ${assetLabel}` : ''} indicates an electrical/power distribution defect under ${catLabel}. Prompt Electrical Maintenance inspection is needed to restore safe operation.`;
      }
      break;
    }

    case 'water': {
      domainBaselineSeverity =
        hints.hasWaterHazardKeyword ||
        context.locationType === 'LAB' ||
        context.locationType === 'SERVER_ROOM' ||
        context.locationType === 'RESTROOM'
          ? 'HIGH'
          : 'MEDIUM';

      detectedTitle = hints.mentionsTapOrSink
        ? `Plumbing fixture / leakage fault${assetLabel ? ` (${assetLabel})` : ''} in ${locationLabel}`
        : `Water supply or drainage issue in ${locationLabel}`;
      detectedDetail = `Uploaded photo from ${locationLabel}${floorSuffix}${assetLabel ? ` (${assetLabel})` : ''} shows active water leakage, fixture malfunction, or drainage obstruction under ${catLabel}. Prompt Maintenance & Plumbing intervention is required to prevent water damage or slip hazards.`;
      break;
    }

    case 'safety': {
      domainBaselineSeverity = hints.hasSafetyHazardKeyword ? 'CRITICAL' : 'HIGH';
      detectedTitle = `Campus safety hazard${assetLabel ? ` near ${assetLabel}` : ''} at ${locationLabel}`;
      detectedDetail = `Visual evidence from ${locationLabel}${floorSuffix}${assetLabel ? ` involving ${assetLabel}` : ''} reveals a physical or electrical safety risk under ${catLabel}. Immediate hazard isolation and remediation are required.`;
      break;
    }

    case 'computer': {
      domainBaselineSeverity =
        hints.hasElectricalHazardKeyword ||
        hints.hasOutageOrCriticalKeyword ||
        context.locationType === 'SERVER_ROOM'
          ? 'HIGH'
          : 'MEDIUM';
      detectedTitle = `${assetLabel ? `${assetLabel} workstation` : 'IT workstation / peripheral'} fault in ${locationLabel}`;
      detectedDetail = `Captured photo from ${locationLabel}${floorSuffix} highlights a hardware, display, power, or peripheral malfunction${assetLabel ? ` affecting ${assetLabel}` : ''}. IT Technical Support diagnosis and repair are needed.`;
      break;
    }

    case 'network': {
      domainBaselineSeverity =
        hints.hasOutageOrCriticalKeyword || context.locationType === 'LAB' ? 'HIGH' : 'MEDIUM';
      detectedTitle = `Network / LAN connectivity fault${assetLabel ? ` (${assetLabel})` : ''} in ${locationLabel}`;
      detectedDetail = `Evidence image from ${locationLabel}${floorSuffix}${assetLabel ? ` involving ${assetLabel}` : ''} shows damaged LAN cabling, disconnected ports, or network switch disruption impacting institutional connectivity.`;
      break;
    }

    case 'teaching': {
      domainBaselineSeverity =
        hints.hasOutageOrCriticalKeyword || context.locationType === 'CLASSROOM'
          ? 'HIGH'
          : 'MEDIUM';
      detectedTitle = `Teaching / AV equipment defect${assetLabel ? ` (${assetLabel})` : ''} in ${locationLabel}`;
      detectedDetail = `Photo from ${locationLabel}${floorSuffix}${assetLabel ? ` (${assetLabel})` : ''} documents a projector, smart board, audio, or display cabling failure under ${catLabel} impacting classroom instruction.`;
      break;
    }

    case 'sanitation': {
      domainBaselineSeverity =
        hints.hasSafetyHazardKeyword ||
        context.locationType === 'RESTROOM' ||
        context.locationType === 'HANDWASH'
          ? 'HIGH'
          : 'MEDIUM';
      detectedTitle = `Sanitation & housekeeping required at ${locationLabel}`;
      detectedDetail = `Uploaded image from ${locationLabel}${floorSuffix}${assetLabel ? ` near ${assetLabel}` : ''} shows cleanliness, spill remediation, hygiene, or waste clearance needs under ${catLabel} for Housekeeping action.`;
      break;
    }

    case 'furniture': {
      domainBaselineSeverity = hints.hasOutageOrCriticalKeyword ? 'MEDIUM' : 'LOW';
      detectedTitle = `Damaged furniture fixture${assetLabel ? ` (${assetLabel})` : ''} in ${locationLabel}`;
      detectedDetail = `Photo from ${locationLabel}${floorSuffix}${assetLabel ? ` involving ${assetLabel}` : ''} documents unstable, broken, or loose classroom/lab furniture requiring repair or replacement.`;
      break;
    }

    default: {
      domainBaselineSeverity = hints.hasSafetyHazardKeyword ? 'HIGH' : 'MEDIUM';
      const scopePrefix = assetLabel ? `${assetLabel} (${locationLabel})` : locationLabel;
      detectedTitle = `${catLabel} issue reported at ${scopePrefix}`;
      detectedDetail =
        hints.cleanFileName.length >= 4
          ? `Visual evidence (${hints.cleanFileName}) from ${locationLabel}${floorSuffix}${assetLabel ? ` affecting ${assetLabel}` : ''} indicates physical fixture or structural maintenance required under ${catLabel}.`
          : `Uploaded photo from ${locationLabel}${floorSuffix}${assetLabel ? ` for ${assetLabel}` : ''} documents a physical infrastructure defect under ${catLabel} requiring inspection and repair.`;
      break;
    }
  }

  const triage = analyzeProblemReport({
    title: detectedTitle,
    description: detectedDetail,
    locationName: locationLabel,
    locationType: context.locationType,
    selectedCategoryId: hints.matchedCategory.id,
  });

  // Never allow electrical faults to drop to LOW severity
  let suggestedSeverity = maxSeverity(triage.suggestedSeverity, domainBaselineSeverity);
  if (hints.domain === 'electrical' && suggestedSeverity === 'LOW') {
    suggestedSeverity = 'MEDIUM';
  }

  // Respect the explicitly resolved domain category rather than letting incidental text override it
  const suggestedCategorySlug = normalizeCategorySlug(
    hints.matchedCategory.slug,
    hints.matchedCategory.slug
  );

  return {
    title: detectedTitle.slice(0, 90),
    description: detectedDetail,
    suggestedCategorySlug,
    suggestedSeverity,
    confidence: Math.max(0.76, Math.min(0.93, triage.confidenceScore)),
    analysisNotes: `Generated via MAMCET contextual visual analyzer (${locationLabel}${catLabel ? ` • ${catLabel}` : ''}${assetLabel ? ` • ${assetLabel}` : ''}).`,
    provider: 'heuristic',
  };
}

async function analyzeWithGeminiVision(params: {
  base64Image: string;
  mimeType: string;
  locationName: string;
  locationType: string;
  floorName: string;
  categoryName: string;
  categorySlug: string;
  assetName: string;
}): Promise<PhotoAnalysisPayload | null> {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    ''
  ).trim();

  if (!apiKey) return null;

  const validCategoryList = INITIAL_CATEGORIES.map(
    (c) => `${c.slug} (${c.name})`
  ).join(', ');

  const prompt = [
    'You are CampusFix AI, the senior facility & IT maintenance inspector for M.A.M. College of Engineering & Technology (MAMCET).',
    'Carefully examine the actual visual hazard, damage, malfunction, or safety risk visible inside the uploaded photograph alongside the institutional context below:',
    `- locationName: "${params.locationName || 'Unknown'}" (Floor: "${params.floorName || 'IT Block'}", RoomType: "${params.locationType || 'CLASSROOM'}")`,
    `- categoryName: "${params.categoryName || 'Unspecified'}" (slug: "${params.categorySlug || ''}")`,
    `- assetName: "${params.assetName || 'General Room Fixture'}"`,
    '',
    'Instructions:',
    '1. Identify the concrete physical or technical defect visible in the photo (e.g., broken/non-spinning ceiling fan, dead/flickering tube light, exposed/burnt wiring, sparking outlet, water pipe/tap leak, wet floor hazard, failed lab PC/monitor, damaged LAN port/cable, faulty projector, broken lock, or sanitation issue).',
    '2. Combine your direct visual observation with locationName, assetName, and categoryName to write an accurate, specific title and 1-2 sentence technical description.',
    '3. Classify suggestedSeverity realistically: CRITICAL (fire/smoke/exposed live wire/shock/severe flooding), HIGH (electrical hazard, active water leak/no water, outage/lab disruption, sanitation failure), MEDIUM (single fan/light fault, single workstation issue, minor tap drip, jammed door), LOW (minor cosmetic scuff/dusting/chair wobble). Never rate electrical faults or active water leaks as LOW.',
    '',
    'Return ONLY a single valid JSON object with these exact keys:',
    '{',
    '  "title": string (concise, accurate summary under 75 characters referencing the defect and asset/location),',
    '  "description": string (specific 1-2 sentence visual observation + required maintenance action),',
    `  "suggestedCategorySlug": one of [${validCategoryList}] (return ONLY the slug string),`,
    '  "suggestedSeverity": one of ["LOW", "MEDIUM", "HIGH", "CRITICAL"],',
    '  "confidence": number between 0.5 and 0.99,',
    '  "analysisNotes": string (1 brief sentence justifying category and severity from what is seen)',
    '}',
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: params.mimeType,
                  data: params.base64Image,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
          maxOutputTokens: 1024,
        },
      }),
    });

    if (!res.ok) {
      console.warn('[api/ai/analyze-photo] Gemini Vision HTTP error:', res.status);
      return null;
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const cleanedText = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsed = JSON.parse(cleanedText) as Record<string, unknown>;
    const title =
      typeof parsed.title === 'string' && parsed.title.trim().length >= 3
        ? parsed.title.trim().slice(0, 90)
        : '';
    const description =
      typeof parsed.description === 'string' && parsed.description.trim().length >= 10
        ? parsed.description.trim()
        : '';

    if (!title || !description) return null;

    const resolvedDomain = resolveCategoryAndDomain(
      params.categorySlug,
      params.categoryName,
      params.assetName,
      ''
    );
    const fallbackSlug = VALID_SLUGS.has(params.categorySlug)
      ? params.categorySlug
      : resolvedDomain.matchedCategory.slug;
    const parsedSlug = normalizeCategorySlug(parsed.suggestedCategorySlug, fallbackSlug);
    let parsedSeverity = normalizeSeverity(parsed.suggestedSeverity, 'MEDIUM');
    if (
      (resolvedDomain.domain === 'electrical' || parsedSlug === 'electrical') &&
      parsedSeverity === 'LOW'
    ) {
      parsedSeverity = 'MEDIUM';
    }

    return {
      title,
      description,
      suggestedCategorySlug: parsedSlug,
      suggestedSeverity: parsedSeverity,
      confidence:
        typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
          ? Math.max(0.5, Math.min(0.99, parsed.confidence))
          : 0.88,
      analysisNotes:
        typeof parsed.analysisNotes === 'string' && parsed.analysisNotes.trim()
          ? parsed.analysisNotes.trim()
          : 'Analyzed via Gemini Vision (gemini-2.5-flash).',
      provider: 'gemini',
    };
  } catch (err) {
    console.warn(
      '[api/ai/analyze-photo] Gemini Vision fallback triggered:',
      err instanceof Error ? err.message : err
    );
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(req: NextRequest) {
  try {
    const authCtx = await resolveServerAuthContext(req);
    if (!authCtx.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Sign in with your @mamcet.com account.' },
        { status: 401 }
      );
    }

    const contentType = (req.headers.get('content-type') || '').toLowerCase();

    let base64Image = '';
    let mimeType = 'image/jpeg';
    let fileName = 'evidence.jpg';
    let locationName = '';
    let locationType: LocationType = 'CLASSROOM';
    let floorName = '';
    let categoryName = '';
    let categorySlug = '';
    let assetName = '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      locationName = String(formData.get('locationName') || '').trim();
      locationType = (String(formData.get('locationType') || 'CLASSROOM').trim().toUpperCase() ||
        'CLASSROOM') as LocationType;
      floorName = String(formData.get('floorName') || '').trim();
      categoryName = String(formData.get('categoryName') || '').trim();
      categorySlug = String(formData.get('categorySlug') || '').trim().toLowerCase();
      assetName = String(formData.get('assetName') || '').trim();

      if (!file || !(file instanceof Blob)) {
        return NextResponse.json(
          { success: false, error: 'Image file is required for AI photo analysis.' },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { success: false, error: 'Image size exceeds the 5MB limit.' },
          { status: 400 }
        );
      }

      mimeType = file.type || 'image/jpeg';
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Unsupported image format. Please use JPEG, PNG, or WebP.',
          },
          { status: 400 }
        );
      }

      fileName = file instanceof File && file.name ? file.name : 'evidence.jpg';
      const arrBuf = await file.arrayBuffer();
      base64Image = Buffer.from(arrBuf).toString('base64');
    } else {
      const body = (await req.json()) as Record<string, unknown>;
      const rawImage = String(body.imageBase64 || body.image || '').trim();
      if (!rawImage) {
        return NextResponse.json(
          { success: false, error: 'Image payload is required for AI photo analysis.' },
          { status: 400 }
        );
      }

      const dataUrlMatch = rawImage.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
      if (dataUrlMatch) {
        mimeType = dataUrlMatch[1];
        base64Image = dataUrlMatch[2];
      } else {
        mimeType = String(body.mimeType || 'image/jpeg');
        base64Image = rawImage;
      }

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Unsupported image format. Please use JPEG, PNG, or WebP.',
          },
          { status: 400 }
        );
      }

      fileName = String(body.fileName || 'evidence.jpg');
      locationName = String(body.locationName || '').trim();
      locationType = (String(body.locationType || 'CLASSROOM').trim().toUpperCase() ||
        'CLASSROOM') as LocationType;
      floorName = String(body.floorName || '').trim();
      categoryName = String(body.categoryName || '').trim();
      categorySlug = String(body.categorySlug || '').trim().toLowerCase();
      assetName = String(body.assetName || '').trim();
    }

    const geminiResult = await analyzeWithGeminiVision({
      base64Image,
      mimeType,
      locationName,
      locationType,
      floorName,
      categoryName,
      categorySlug,
      assetName,
    });

    const analysis =
      geminiResult ||
      buildFallbackAnalysis({
        fileName,
        locationName,
        locationType,
        floorName,
        categoryName,
        categorySlug,
        assetName,
      });

    return NextResponse.json({
      success: true,
      analysis,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? `Photo analysis error: ${err.message}`
            : 'Unable to analyze uploaded photo.',
      },
      { status: 500 }
    );
  }
}
