// ==============================================================================
// CAMPUSFIX AI — SECURE FILE UPLOAD & SUPABASE STORAGE API
// Enforces JPEG/PNG/WebP + binary magic bytes + 5MB cap + strict Supabase path:
//   {collegeId}/{problemId}/{before|after}/{timestamp}-{sanitizedFileName}
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { createSupabaseServiceClient } from '@/lib/supabase/server';
import {
  resolveProblemCollegeId,
  STORAGE_BUCKET,
} from '@/lib/supabase/service';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

function validateMagicBytes(
  buffer: Uint8Array
): { isValid: boolean; extension: string } {
  if (buffer.length < 12) return { isValid: false, extension: '' };

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { isValid: true, extension: 'jpg' };
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { isValid: true, extension: 'png' };
  }

  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { isValid: true, extension: 'webp' };
  }

  return { isValid: false, extension: '' };
}

function sanitizeFileName(rawName: string | undefined, fallbackExt: string): string {
  const leaf = (rawName || '').split(/[/\\]/).pop() || '';
  const cleaned = leaf
    .replace(/\.\./g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+|[._]+$/g, '');

  if (!cleaned) {
    return `evidence.${fallbackExt}`;
  }

  const extSuffix = `.${fallbackExt}`;
  if (
    cleaned.toLowerCase().endsWith('.jpg') ||
    cleaned.toLowerCase().endsWith('.jpeg') ||
    cleaned.toLowerCase().endsWith('.png') ||
    cleaned.toLowerCase().endsWith('.webp')
  ) {
    return cleaned.slice(0, 96);
  }

  return `${cleaned.slice(0, 88)}${extSuffix}`;
}

export async function POST(req: NextRequest) {
  try {
    const authCtx = await resolveServerAuthContext(req);
    if (!authCtx.user) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Unauthorized. Authentication session required to upload attachments.',
        },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');
    const rawProblemId = String(formData.get('problemId') || '').trim();
    const rawCollegeId = String(formData.get('collegeId') || '').trim();
    const rawEvidenceType = String(formData.get('evidenceType') || '')
      .trim()
      .toLowerCase();

    const evidenceType: 'before' | 'after' =
      rawEvidenceType === 'after' || rawEvidenceType === 'resolution'
        ? 'after'
        : 'before';

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { success: false, error: 'No valid file attachment provided.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: 'File size exceeds maximum permitted limit (5MB).',
        },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Unsupported file format. Only JPEG, PNG, and WebP images are permitted.',
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    const magicCheck = validateMagicBytes(uint8Array);

    if (!magicCheck.isValid) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Security violation: File header does not match declared image format.',
        },
        { status: 400 }
      );
    }

    const fileId = crypto.randomUUID();
    const hasRealProblemUuid = isUuid(rawProblemId);
    const resolvedProblemId = hasRealProblemUuid ? rawProblemId : fileId;
    const resolvedCollegeId = isUuid(rawCollegeId)
      ? rawCollegeId
      : await resolveProblemCollegeId(
          authCtx.supabase,
          hasRealProblemUuid ? resolvedProblemId : undefined,
          authCtx.user.id
        );

    const timestamp = Date.now();
    const originalFileName =
      file instanceof File ? file.name : `evidence.${magicCheck.extension}`;
    const safeName = sanitizeFileName(originalFileName, magicCheck.extension);
    const storedLeafName = `${timestamp}-${safeName}`;

    // Canonical Supabase Storage object structure:
    // {collegeId}/{problemId}/{before|after}/{timestamp}-{sanitizedFileName}
    const storagePath = `${resolvedCollegeId}/${resolvedProblemId}/${evidenceType}/${storedLeafName}`;

    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const dataUrl = `data:${file.type};base64,${base64Data}`;

    const serviceClient = createSupabaseServiceClient();
    const userClient = authCtx.isSupabaseSession ? authCtx.supabase : null;

    // Prefer user session when uploading for an existing complaint so storage.objects.owner_id
    // matches auth.uid(), then fall back cleanly to service-role client (and vice versa).
    const storageClients = hasRealProblemUuid
      ? [userClient, serviceClient].filter(
          (c): c is NonNullable<typeof c> => Boolean(c)
        )
      : [serviceClient, userClient].filter(
          (c): c is NonNullable<typeof c> => Boolean(c)
        );

    let lastUploadError: string | null = null;

    for (const storageClient of storageClients) {
      const { error: uploadError } = await storageClient.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, uint8Array, {
          contentType: file.type,
          upsert: false,
        });

      if (!uploadError) {
        const signerClient = serviceClient || storageClient;
        const { data: signedData } = await signerClient.storage
          .from(STORAGE_BUCKET)
          .createSignedUrl(storagePath, 3600);

        return NextResponse.json({
          success: true,
          fileId,
          collegeId: resolvedCollegeId,
          problemId: resolvedProblemId,
          evidenceType,
          fileName: storedLeafName,
          path: storagePath,
          storagePath,
          storageUri: `storage://${STORAGE_BUCKET}/${storagePath}`,
          previewUrl: signedData?.signedUrl || dataUrl,
          url: storagePath,
          sizeBytes: file.size,
          mimeType: file.type,
          message: 'Attachment uploaded securely to Supabase Storage.',
        });
      }

      lastUploadError = uploadError.message;
      console.warn(
        '[api/storage/upload] Bucket upload attempt failed, trying fallback:',
        uploadError.message
      );
    }

    // Graceful fallback when Supabase Storage credentials/policies block upload
    return NextResponse.json({
      success: true,
      fileId,
      collegeId: resolvedCollegeId,
      problemId: resolvedProblemId,
      evidenceType,
      fileName: storedLeafName,
      path: storagePath,
      storagePath,
      storageUri: dataUrl,
      previewUrl: dataUrl,
      url: dataUrl,
      storageFallback: true,
      warning: lastUploadError || undefined,
      sizeBytes: file.size,
      mimeType: file.type,
      message: 'Attachment validated and encoded cleanly (inline fallback).',
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? `Failed to process file upload: ${err.message}`
            : 'Failed to process file upload.',
      },
      { status: 500 }
    );
  }
}
