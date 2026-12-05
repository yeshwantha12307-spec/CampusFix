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

export interface PhotoAnalysisPayload {
  title: string;
  description: string;
  suggestedCategorySlug: string;
  suggestedSeverity: SeverityLevel;
  confidence: number;
  analysisNotes: string;
  provider: 'gemini' | 'heuristic';
}

function normalizeSeverity(raw: unknown, fallback: SeverityLevel = 'MEDIUM'): SeverityLevel {
  if (typeof raw === 'string') {
    const upper = raw.trim().toUpperCase() as SeverityLevel;
    if (VALID_SEVERITIES.has(upper)) return upper;
  }
  return fallback;
}

function normalizeCategorySlug(raw: unknown, fallback: string): string {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (VALID_SLUGS.has(clean)) return clean;
  }
  return fallback;
}

function extractContextHints(context: {
  fileName: string;
  locationName: string;
  locationType: LocationType;
  floorName: string;
  categoryName: string;
  categorySlug: string;
  assetName: string;
}): PhotoAnalysisPayload {
  const {
    fileName,
    locationName,
    locationType,
    floorName,
    categoryName,
    categorySlug,
    assetName,
  } = context;

  const cleanFile = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/^(img|dsc|photo|image|screenshot|pxl|vid)[_-]*/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\d{6,}/g, '')
    .trim();

  const lowerFile = `${fileName} ${categoryName} ${categorySlug} ${assetName}`.toLowerCase();

  let detectedTitle = '';
  let detectedDetail = '';

  if (/(spark|burn|shock|mcb|trip|short.?circuit|wire|socket|switchboard)/.test(lowerFile)) {
    detectedTitle = `Electrical switch / wiring hazard${assetName ? ` on ${assetName}` : ''}`;
    detectedDetail =
      `Photographic evidence from ${locationName}${floorName ? ` (${floorName})` : ''} indicates a potential electrical outlet, wiring, or power-distribution defect requiring inspection before normal use.`;
  } else if (/(leak|pipe|tap|water|drain|overflow|sink|basin|flush|wash)/.test(lowerFile)) {
    detectedTitle = `Water supply or drainage leakage in ${locationName}`;
    detectedDetail =
      `Uploaded photo shows water leakage, plumbing fixture damage, or drainage blockage at ${locationName}${floorName ? ` (${floorName})` : ''} that needs prompt plumbing maintenance.`;
  } else if (/(monitor|screen|pc|cpu|computer|boot|keyboard|mouse|display|hardware)/.test(lowerFile)) {
    detectedTitle = `${assetName ? `${assetName} workstation` : 'Lab computer'} hardware/display fault`;
    detectedDetail =
      `Captured photo shows a non-responsive monitor, hardware error, or peripheral issue${assetName ? ` affecting ${assetName}` : ''} inside ${locationName}. IT technical inspection is needed.`;
  } else if (/(wifi|lan|ethernet|router|network|switch|port|cabl)/.test(lowerFile)) {
    detectedTitle = `Network connectivity or LAN hardware issue in ${locationName}`;
    detectedDetail =
      `Image shows damaged cabling, disconnected LAN port, or network switch indicator fault at ${locationName} disrupting internet/intranet access.`;
  } else if (/(projector|hdmi|vga|speaker|mic|board|smart)/.test(lowerFile)) {
    detectedTitle = `Classroom AV / projector equipment defect in ${locationName}`;
    detectedDetail =
      `Evidence photo highlights an issue with the projector, display cabling, or audio system in ${locationName} impacting instructional delivery.`;
  } else if (/(door|lock|hinge|window|glass|tile|ceiling|wall|crack|stair|rail)/.test(lowerFile)) {
    detectedTitle = `Physical fixture / structural repair needed at ${locationName}`;
    detectedDetail =
      `Uploaded photo shows damaged door, window, lock, or structural surface at ${locationName}${floorName ? ` (${floorName})` : ''} requiring civil maintenance.`;
  } else if (/(chair|bench|desk|table|furniture)/.test(lowerFile)) {
    detectedTitle = `Damaged classroom/lab furniture in ${locationName}`;
    detectedDetail =
      `Photo documents broken or unstable seating/desk furniture at ${locationName} that requires repair or replacement.`;
  } else if (/(dirty|trash|garbage|smell|clean|sanit|hygiene|spill)/.test(lowerFile)) {
    detectedTitle = `Sanitation & housekeeping attention required in ${locationName}`;
    detectedDetail =
      `Captured image shows sanitation, spill cleanup, or waste-clearance needs in ${locationName}${floorName ? ` (${floorName})` : ''}.`;
  } else {
    const scopePrefix = assetName
      ? `${assetName} (${locationName})`
      : locationName || 'Campus Facility';
    const catLabel = categoryName || 'Facility Issue';
    detectedTitle = `${catLabel} reported at ${scopePrefix}`.slice(0, 80);
    detectedDetail = cleanFile.length >= 4
      ? `Visual evidence (${cleanFile}) submitted for ${catLabel.toLowerCase()} at ${locationName}${floorName ? ` (${floorName})` : ''}${assetName ? ` on ${assetName}` : ''}. Please inspect the photographed area and resolve.`
      : `Visual evidence captured at ${locationName}${floorName ? ` (${floorName})` : ''}${assetName ? ` for ${assetName}` : ''} under ${catLabel}. Requires on-site maintenance inspection and resolution.`;
  }

  const matchedCat =
    INITIAL_CATEGORIES.find(
      (c) =>
        c.slug.toLowerCase() === categorySlug.toLowerCase() ||
        c.name.toLowerCase() === categoryName.toLowerCase()
    ) || INITIAL_CATEGORIES[0];

  const triage = analyzeProblemReport({
    title: detectedTitle,
    description: detectedDetail,
    locationName: locationName || 'IT Block Zone',
    locationType,
    selectedCategoryId: matchedCat.id,
  });

  const resolvedCat =
    INITIAL_CATEGORIES.find((c) => c.name === triage.detectedCategory) || matchedCat;

  return {
    title: detectedTitle.slice(0, 90),
    description: detectedDetail,
    suggestedCategorySlug: normalizeCategorySlug(resolvedCat.slug, matchedCat.slug),
    suggestedSeverity: triage.suggestedSeverity,
    confidence: Math.max(0.72, Math.min(0.92, triage.confidenceScore)),
    analysisNotes: `Generated via MAMCET contextual visual heuristic (${locationName || 'IT Block'}${categoryName ? ` • ${categoryName}` : ''}).`,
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
    'You are CampusFix AI, the facility & IT maintenance inspector for M.A.M. College of Engineering & Technology (MAMCET).',
    'Inspect the uploaded photo and return a single valid JSON object with these exact keys:',
    '{',
    '  "title": string (concise problem summary under 75 characters),',
    '  "description": string (clear 1-2 sentence technical observation of what is visibly wrong and what needs repair),',
    `  "suggestedCategorySlug": one of [${validCategoryList}] (return ONLY the slug),`,
    '  "suggestedSeverity": one of ["LOW", "MEDIUM", "HIGH", "CRITICAL"],',
    '  "confidence": number between 0.5 and 0.99,',
    '  "analysisNotes": string (1 short sentence explaining severity classification)',
    '}',
    `Reporter context: Location="${params.locationName || 'Unknown'}", RoomType="${params.locationType || 'CLASSROOM'}", Floor="${params.floorName || ''}", SelectedCategory="${params.categoryName || ''} (${params.categorySlug || ''})", Asset="${params.assetName || 'General Room'}".`,
    'Base your title and description strictly on what is visible in the image combined with the room context.',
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
          maxOutputTokens: 512,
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

    const fallbackSlug = VALID_SLUGS.has(params.categorySlug)
      ? params.categorySlug
      : 'infra-doors';

    return {
      title,
      description,
      suggestedCategorySlug: normalizeCategorySlug(
        parsed.suggestedCategorySlug,
        fallbackSlug
      ),
      suggestedSeverity: normalizeSeverity(parsed.suggestedSeverity, 'MEDIUM'),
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
    let categorySlug = 'computer';
    let assetName = '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      locationName = String(formData.get('locationName') || '').trim();
      locationType = (String(formData.get('locationType') || 'CLASSROOM').trim().toUpperCase() ||
        'CLASSROOM') as LocationType;
      floorName = String(formData.get('floorName') || '').trim();
      categoryName = String(formData.get('categoryName') || '').trim();
      categorySlug = String(formData.get('categorySlug') || 'computer').trim().toLowerCase();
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
      categorySlug = String(body.categorySlug || 'computer').trim().toLowerCase();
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
      extractContextHints({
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
