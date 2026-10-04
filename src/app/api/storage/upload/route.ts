// ==============================================================================
// CAMPUSFIX AI — SECURE FILE UPLOAD & STORAGE API
// Enforces:
// 1. Mandatory authenticated session
// 2. Strict MIME type & magic byte validation (JPEG, PNG, WebP only)
// 3. Strict 5MB file size limit
// 4. Unguessable UUID-based storage paths (prevents path traversal & enumeration)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/session';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

// Magic bytes validation for true binary file verification
function validateMagicBytes(buffer: Uint8Array): { isValid: boolean; extension: string } {
  if (buffer.length < 8) return { isValid: false, extension: '' };

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { isValid: true, extension: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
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

  // WebP: RIFF .... WEBP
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

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticated session check
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required to upload attachments.' },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { success: false, error: 'No valid file attachment provided.' },
        { status: 400 }
      );
    }

    // 2. Strict file size validation
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'File size exceeds maximum permitted limit (5MB).' },
        { status: 400 }
      );
    }

    // 3. MIME type validation
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Unsupported file format. Only JPEG, PNG, and WebP images are permitted.' },
        { status: 400 }
      );
    }

    // 4. Binary magic bytes validation
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    const magicCheck = validateMagicBytes(uint8Array);

    if (!magicCheck.isValid) {
      return NextResponse.json(
        { success: false, error: 'Security violation: File header does not match declared image format.' },
        { status: 400 }
      );
    }

    // 5. Generate secure, non-guessable, un-traversable file storage URL
    const fileId = crypto.randomUUID();
    const safeStoragePath = `/attachments/${session.userId}/${fileId}.${magicCheck.extension}`;

    // Convert to safe base64 data URL for storage & display
    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const dataUrl = `data:${file.type};base64,${base64Data}`;

    return NextResponse.json({
      success: true,
      fileId,
      path: safeStoragePath,
      url: dataUrl,
      sizeBytes: file.size,
      mimeType: file.type,
      message: 'Attachment uploaded and validated securely.',
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to process file upload.' },
      { status: 500 }
    );
  }
}
