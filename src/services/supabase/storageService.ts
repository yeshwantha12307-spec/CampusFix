import { getSupabaseClient } from '../../lib/supabase';

export const TICKET_ATTACHMENTS_BUCKET = 'ticket-attachments';
export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedAttachmentMimeType = (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number];

export interface AttachmentValidationResult {
  valid: boolean;
  error?: string;
}

export interface UploadedAttachmentResult {
  bucket: string;
  storagePath: string;
  mimeType: AllowedAttachmentMimeType;
  sizeBytes: number;
}

const MIME_TO_EXT: Record<AllowedAttachmentMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Validates file size (<= 5 MB) and MIME type (JPEG, PNG, WebP) matching bucket constraints.
 */
export function validateAttachmentFile(file: File | Blob): AttachmentValidationResult {
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.includes(mime as AllowedAttachmentMimeType)) {
    return {
      valid: false,
      error: 'Unsupported file type. Only JPEG, PNG, and WebP images are allowed.',
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: 'Selected image file is empty.',
    };
  }

  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    return {
      valid: false,
      error: 'Image exceeds the 5 MB maximum upload limit.',
    };
  }

  return { valid: true };
}

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'unknown';
}

function generateUniqueId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Builds a collision-resistant private storage path scoped by college and complaint.
 */
export function buildSafeAttachmentPath(params: {
  collegeId: string;
  problemId: string;
  evidenceType: 'initial' | 'before' | 'after' | 'reopen';
  mimeType: AllowedAttachmentMimeType;
}): string {
  const collegeSeg = sanitizeSegment(params.collegeId);
  const problemSeg = sanitizeSegment(params.problemId);
  const ext = MIME_TO_EXT[params.mimeType] || 'jpg';
  return `${collegeSeg}/${problemSeg}/${params.evidenceType}/${generateUniqueId()}.${ext}`;
}

/**
 * Uploads a validated image directly to the private `ticket-attachments` Supabase Storage bucket.
 * Never returns or constructs a public URL.
 */
export async function uploadComplaintAttachment(params: {
  file: File | Blob;
  collegeId: string;
  problemId: string;
  evidenceType: 'initial' | 'before' | 'after' | 'reopen';
}): Promise<UploadedAttachmentResult> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured. Cannot upload attachment.');
  }

  const validation = validateAttachmentFile(params.file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const mimeType = params.file.type.toLowerCase() as AllowedAttachmentMimeType;
  const storagePath = buildSafeAttachmentPath({
    collegeId: params.collegeId,
    problemId: params.problemId,
    evidenceType: params.evidenceType,
    mimeType,
  });

  const { error } = await client.storage
    .from(TICKET_ATTACHMENTS_BUCKET)
    .upload(storagePath, params.file, {
      contentType: mimeType,
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    throw new Error(`Attachment upload failed: ${error.message}`);
  }

  return {
    bucket: TICKET_ATTACHMENTS_BUCKET,
    storagePath,
    mimeType,
    sizeBytes: params.file.size,
  };
}

/**
 * Removes an uploaded object (used for rollback cleanup if database metadata persistence fails).
 */
export async function deleteComplaintAttachment(storagePath: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !storagePath) return;

  const { error } = await client.storage
    .from(TICKET_ATTACHMENTS_BUCKET)
    .remove([storagePath]);

  if (error) {
    throw new Error(`Attachment cleanup failed: ${error.message}`);
  }
}

/**
 * Generates a short-lived signed URL for viewing private complaint evidence.
 */
export async function getSignedAttachmentUrl(
  storagePath: string,
  expiresInSeconds = 300
): Promise<string> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const { data, error } = await client.storage
    .from(TICKET_ATTACHMENTS_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate signed URL for private attachment.');
  }

  return data.signedUrl;
}
