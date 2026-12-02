import { getSupabaseClient } from '../../lib/supabase';
import {
  Category,
  Complaint,
  ComplaintImage,
  EvidencePhoto,
  Priority,
  StaffNote,
  Status,
  TimelineEvent,
} from '../../types';
import {
  DbAttachment,
  DbProblem,
  DbProblemAssignment,
  DbProblemComment,
  DbProblemStatusHistory,
  DbReporterConfirmation,
} from '../../types/database';
import { SupabaseReferenceBundle } from './referenceService';
import {
  deleteComplaintAttachment,
  getSignedAttachmentUrl,
  uploadComplaintAttachment,
} from './storageService';

export function mapDbStatusToUiStatus(dbStatus: string): Status {
  switch (dbStatus.toUpperCase()) {
    case 'REPORTED':
      return 'Submitted';
    case 'ASSIGNED':
      return 'Assigned';
    case 'ACCEPTED':
      return 'Accepted';
    case 'IN_PROGRESS':
      return 'In Progress';
    case 'RESOLVED_BY_STAFF':
    case 'AWAITING_CONFIRMATION':
      return 'Work Completed';
    case 'CLOSED':
    case 'CONFIRMED':
      return 'Resolved';
    case 'REOPENED':
      return 'Reopened';
    case 'ESCALATED':
      return 'Escalated';
    case 'REJECTED':
      return 'Rejected';
    default:
      return 'Submitted';
  }
}

export function mapDbSeverityToUiPriority(severity: string): Priority {
  switch (severity.toUpperCase()) {
    case 'CRITICAL':
      return 'Critical';
    case 'HIGH':
      return 'High';
    case 'LOW':
      return 'Low';
    case 'MEDIUM':
    default:
      return 'Medium';
  }
}

export function mapUiPriorityToDbSeverity(priority: Priority): string {
  return priority.toUpperCase();
}

function mapCategoryName(rawName?: string): Category {
  const valid: Category[] = [
    'Network',
    'Electrical',
    'Plumbing',
    'Sanitation',
    'Transport',
    'Hostel',
    'Laboratory',
    'Security',
    'Infrastructure',
    'Furniture',
    'Civil Works',
    'Other',
  ];
  if (!rawName) return 'Other';
  const match = valid.find((c) => rawName.toLowerCase().includes(c.toLowerCase()));
  return match || 'Other';
}

function severityScoreFromLabel(severity: string): number {
  switch (severity.toUpperCase()) {
    case 'CRITICAL':
      return 9;
    case 'HIGH':
      return 7;
    case 'LOW':
      return 3;
    case 'MEDIUM':
    default:
      return 5;
  }
}

/**
 * Converts a browser data URL (from CameraCapture or compressed upload) into a Blob
 * for private upload to Supabase Storage `ticket-attachments`.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  if (!header || !base64) {
    throw new Error('Invalid image data format.');
  }
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function resolvePhotoBlob(source: File | Blob | string): Promise<Blob> {
  if (source instanceof Blob) {
    return source;
  }
  if (source.startsWith('data:')) {
    return dataUrlToBlob(source);
  }
  throw new Error('Only local captured or uploaded image files may be attached.');
}

export async function fetchAllAuthorizedComplaints(
  refs: SupabaseReferenceBundle
): Promise<Complaint[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data: problemsData, error: problemsError } = await client
    .from('problems')
    .select('*')
    .order('created_at', { ascending: false });

  if (problemsError) {
    throw new Error(`Failed to load complaints: ${problemsError.message}`);
  }

  const problems = (problemsData || []) as DbProblem[];
  if (problems.length === 0) return [];

  const problemIds = problems.map((p) => p.id);

  const [historyRes, commentsRes, attachmentsRes, assignmentsRes, confirmationsRes] =
    await Promise.all([
      client
        .from('problem_status_history')
        .select('*')
        .in('problem_id', problemIds)
        .order('created_at', { ascending: true }),
      client
        .from('problem_comments')
        .select('*')
        .in('problem_id', problemIds)
        .order('created_at', { ascending: true }),
      client
        .from('attachments')
        .select('*')
        .in('problem_id', problemIds)
        .order('created_at', { ascending: true }),
      client
        .from('problem_assignments')
        .select('*')
        .in('problem_id', problemIds)
        .order('created_at', { ascending: false }),
      client
        .from('reporter_confirmations')
        .select('*')
        .in('problem_id', problemIds)
        .order('confirmed_at', { ascending: false }),
    ]);

  const locationMap = new Map(refs.locations.map((l) => [l.id, l]));
  const floorMap = new Map(refs.floors.map((f) => [f.id, f]));
  const buildingMap = new Map(refs.buildings.map((b) => [b.id, b]));
  const collegeMap = new Map(refs.colleges.map((c) => [c.id, c]));
  const deptMap = new Map(refs.departments.map((d) => [d.id, d]));
  const categoryMap = new Map(refs.categories.map((c) => [c.id, c]));
  const teamMap = new Map(refs.responsibleTeams.map((t) => [t.id, t]));

  const historyByProblem = new Map<string, DbProblemStatusHistory[]>();
  ((historyRes.data || []) as DbProblemStatusHistory[]).forEach((h) => {
    const arr = historyByProblem.get(h.problem_id) || [];
    arr.push(h);
    historyByProblem.set(h.problem_id, arr);
  });

  const commentsByProblem = new Map<string, DbProblemComment[]>();
  ((commentsRes.data || []) as DbProblemComment[]).forEach((c) => {
    const arr = commentsByProblem.get(c.problem_id) || [];
    arr.push(c);
    commentsByProblem.set(c.problem_id, arr);
  });

  const attachmentsByProblem = new Map<string, DbAttachment[]>();
  ((attachmentsRes.data || []) as DbAttachment[]).forEach((a) => {
    const arr = attachmentsByProblem.get(a.problem_id) || [];
    arr.push(a);
    attachmentsByProblem.set(a.problem_id, arr);
  });

  const assignmentsByProblem = new Map<string, DbProblemAssignment[]>();
  ((assignmentsRes.data || []) as DbProblemAssignment[]).forEach((asgn) => {
    const arr = assignmentsByProblem.get(asgn.problem_id) || [];
    arr.push(asgn);
    assignmentsByProblem.set(asgn.problem_id, arr);
  });

  const confirmationsByProblem = new Map<string, DbReporterConfirmation[]>();
  ((confirmationsRes.data || []) as DbReporterConfirmation[]).forEach((conf) => {
    const arr = confirmationsByProblem.get(conf.problem_id) || [];
    arr.push(conf);
    confirmationsByProblem.set(conf.problem_id, arr);
  });

  // Resolve short-lived signed URLs for private attachments
  const signedUrlMap = new Map<string, string>();
  const allAttachments = (attachmentsRes.data || []) as DbAttachment[];
  await Promise.all(
    allAttachments.map(async (att) => {
      try {
        const signed = await getSignedAttachmentUrl(att.file_path, 600);
        signedUrlMap.set(att.id, signed);
      } catch {
        // Attachment might not be accessible for current role or missing object
      }
    })
  );

  return problems.map((p) => {
    const loc = locationMap.get(p.location_id);
    const floor = loc ? floorMap.get(loc.floor_id) : undefined;
    const building = floor ? buildingMap.get(floor.building_id) : undefined;
    const college = building ? collegeMap.get(building.college_id) : undefined;
    const dept = loc?.department_id ? deptMap.get(loc.department_id) : undefined;
    const cat = categoryMap.get(p.category_id);
    const team = teamMap.get(p.responsible_team_id);

    const problemHistory = historyByProblem.get(p.id) || [];
    const problemComments = commentsByProblem.get(p.id) || [];
    const problemAttachments = attachmentsByProblem.get(p.id) || [];
    const latestConf = (confirmationsByProblem.get(p.id) || [])[0];

    const images: ComplaintImage[] = [];
    let beforePhoto: EvidencePhoto | undefined;
    let afterPhoto: EvidencePhoto | undefined;

    for (const att of problemAttachments) {
      const url = signedUrlMap.get(att.id);
      if (!url) continue;
      const typeUpper = att.attachment_type.toUpperCase();
      if (typeUpper === 'BEFORE' || typeUpper === 'BEFORE_WORK') {
        beforePhoto = {
          id: att.id,
          url,
          type: 'before',
          uploadedAt: att.created_at || p.created_at || new Date().toISOString(),
          uploadedBy: { id: att.uploaded_by_user_id, name: p.assigned_staff_name || 'Staff', role: 'Staff' },
        };
      } else if (typeUpper === 'AFTER' || typeUpper === 'RESOLUTION' || typeUpper === 'RESOLUTION_PROOF') {
        afterPhoto = {
          id: att.id,
          url,
          type: 'after',
          uploadedAt: att.created_at || p.updated_at || new Date().toISOString(),
          uploadedBy: { id: att.uploaded_by_user_id, name: p.resolved_by_staff_name || p.assigned_staff_name || 'Staff', role: 'Staff' },
        };
      } else {
        images.push({
          id: att.id,
          url,
          label: att.file_name,
          capturedAt: att.created_at || p.created_at || new Date().toISOString(),
          isLiveCapture: true,
        });
      }
    }

    const timeline: TimelineEvent[] = problemHistory.map((h) => ({
      id: h.id,
      status: mapDbStatusToUiStatus(h.new_status),
      title: `Status: ${h.new_status}`,
      description: h.note || `Transitioned to ${h.new_status}`,
      timestamp: h.created_at || p.created_at || new Date().toISOString(),
      actorName: h.changed_by_name || 'System',
      actorRole: h.changed_by_role || 'SYSTEM',
    }));

    const staffNotes: StaffNote[] = problemComments.map((c) => ({
      id: c.id,
      authorId: c.user_id,
      authorName: c.author_name,
      authorRole: c.author_role,
      text: c.comment,
      createdAt: c.created_at || new Date().toISOString(),
      isInternal: Boolean(c.is_internal_only),
    }));

    const uiStatus = mapDbStatusToUiStatus(p.status);
    const uiPriority = mapDbSeverityToUiPriority(p.severity);
    const tenantId = building?.college_id || team?.college_id || 'mam-cet-demo';

    return {
      id: p.id,
      ticket_id: p.ticket_id,
      ticketNumber: p.ticket_id,
      tenantId,
      tenant_id: tenantId,
      title: p.title,
      description: p.description,
      location: {
        campus: college?.name || 'Campus',
        building: building?.name || 'Campus Building',
        floor: floor?.name || 'Floor',
        room: loc?.room_number || loc?.name || 'Room',
      },
      location_id: p.location_id,
      category: mapCategoryName(cat?.name),
      department: dept?.short_code || dept?.name || 'IT',
      reportedDepartment: dept?.short_code || dept?.name || 'IT',
      responsibleDepartment: team?.name || 'IT',
      responsibleTeam: team?.name || 'Campus Support Team',
      responsible_team_id: p.responsible_team_id,
      responsibleStaffName: p.assigned_staff_name || undefined,
      assigned_staff_id: p.assigned_staff_id || undefined,
      isCrossDepartment: false,
      priority: uiPriority,
      severity: severityScoreFromLabel(p.severity),
      status: uiStatus,
      confidence: Number(p.ai_confidence ?? 90),
      aiSummary: p.ai_analysis_notes || p.description,
      aiRecommendation: p.resolution_notes || `Routed to ${team?.name || 'responsible team'}.`,
      sentiment: uiPriority === 'Critical' ? 'Urgent' : 'Neutral',
      createdAt: p.created_at || new Date().toISOString(),
      created_at: p.created_at || undefined,
      updatedAt: p.updated_at || p.created_at || new Date().toISOString(),
      updated_at: p.updated_at || undefined,
      resolvedAt: p.resolved_at || undefined,
      resolved_at: p.resolved_at || undefined,
      verifiedAt: p.confirmed_at || undefined,
      verified_at: p.confirmed_at || undefined,
      resolutionDetails: p.resolution_notes || undefined,
      resolutionProof: afterPhoto?.url,
      verificationStatus:
        p.reporter_confirmation === 'CONFIRMED'
          ? 'Verified'
          : p.reporter_confirmation === 'REOPENED'
          ? 'Reopened'
          : uiStatus === 'Work Completed'
          ? 'Pending Verification'
          : 'Unverified',
      imageUrl: images[0]?.url,
      images,
      beforePhoto,
      afterPhoto,
      reportedBy: {
        id: p.reporter_id,
        name: p.reporter_name,
        email: p.reporter_email,
        role: p.reporter_role.toLowerCase() as any,
        department: dept?.short_code || 'IT',
      },
      assignedTo: p.assigned_staff_id
        ? {
            staffId: p.assigned_staff_id,
            staffName: p.assigned_staff_name || undefined,
            department: team?.name || 'IT',
            team: team?.name,
          }
        : undefined,
      studentConfirmed: p.reporter_confirmation === 'CONFIRMED',
      reopenReason:
        latestConf && !latestConf.is_satisfied ? latestConf.feedback || undefined : undefined,
      feedback:
        p.confirmation_feedback || latestConf?.feedback
          ? {
              rating: latestConf?.is_satisfied ? 5 : 2,
              comment: p.confirmation_feedback || latestConf?.feedback || undefined,
              submittedAt: p.confirmed_at || latestConf?.confirmed_at || new Date().toISOString(),
            }
          : undefined,
      timeline,
      staffNotes,
    };
  });
}

export async function createSupabaseComplaint(params: {
  collegeId: string;
  locationId: string;
  categoryId: string;
  problemTypeId?: string | null;
  assetId?: string | null;
  title: string;
  description: string;
  severity: string;
  aiSuggestedSeverity?: string | null;
  aiConfidence?: number | null;
  aiAnalysisNotes?: string | null;
  responsibleTeamId?: string | null;
  photoSources?: (File | Blob | string)[];
}): Promise<DbProblem> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data: problem, error } = await client.rpc('submit_campus_problem', {
    p_location_id: params.locationId,
    p_category_id: params.categoryId,
    p_title: params.title,
    p_description: params.description,
    p_problem_type_id: params.problemTypeId ?? null,
    p_asset_id: params.assetId ?? null,
    p_severity: params.severity,
    p_ai_suggested_severity: params.aiSuggestedSeverity ?? null,
    p_ai_confidence: params.aiConfidence ?? null,
    p_ai_analysis_notes: params.aiAnalysisNotes ?? null,
    p_responsible_team_id: params.responsibleTeamId ?? null,
  });

  if (error || !problem) {
    throw new Error(error?.message || 'Failed to submit complaint to database.');
  }

  const created = problem as DbProblem;

  // Upload any attached photos to private `ticket-attachments` and register metadata
  if (params.photoSources && params.photoSources.length > 0) {
    for (let i = 0; i < params.photoSources.length; i++) {
      const blob = await resolvePhotoBlob(params.photoSources[i]);
      const uploaded = await uploadComplaintAttachment({
        file: blob,
        collegeId: params.collegeId,
        problemId: created.id,
        evidenceType: 'initial',
      });

      const { error: metaErr } = await client.rpc('register_problem_attachment', {
        p_problem_id: created.id,
        p_attachment_type: 'INITIAL',
        p_file_name: `evidence-${i + 1}.jpg`,
        p_file_path: uploaded.storagePath,
        p_mime_type: uploaded.mimeType,
        p_file_size_bytes: uploaded.sizeBytes,
      });

      if (metaErr) {
        await deleteComplaintAttachment(uploaded.storagePath).catch(() => {});
        throw new Error(`Complaint created, but attachment registration failed: ${metaErr.message}`);
      }
    }
  }

  return created;
}

export async function transitionSupabaseProblemStatus(params: {
  collegeId: string;
  problemId: string;
  newStatus: 'ACCEPTED' | 'IN_PROGRESS' | 'RESOLVED_BY_STAFF' | 'AWAITING_CONFIRMATION';
  note?: string;
  resolutionNotes?: string;
  evidencePhoto?: File | Blob | string;
  evidenceType?: 'before' | 'after';
}): Promise<DbProblem> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  let uploadedPath: string | null = null;
  let uploadedMime: string | null = null;
  let uploadedSize = 0;

  if (params.evidencePhoto) {
    const blob = await resolvePhotoBlob(params.evidencePhoto);
    const evType = params.evidenceType || 'after';
    const uploaded = await uploadComplaintAttachment({
      file: blob,
      collegeId: params.collegeId,
      problemId: params.problemId,
      evidenceType: evType,
    });
    uploadedPath = uploaded.storagePath;
    uploadedMime = uploaded.mimeType;
    uploadedSize = uploaded.sizeBytes;
  }

  const { data, error } = await client.rpc('staff_transition_problem', {
    p_problem_id: params.problemId,
    p_new_status: params.newStatus,
    p_note: params.note ?? null,
    p_resolution_notes: params.resolutionNotes ?? null,
    p_resolution_proof_url: uploadedPath,
  });

  if (error || !data) {
    if (uploadedPath) {
      await deleteComplaintAttachment(uploadedPath).catch(() => {});
    }
    throw new Error(error?.message || 'Failed to update complaint status.');
  }

  if (uploadedPath && uploadedMime) {
    const { error: metaErr } = await client.rpc('register_problem_attachment', {
      p_problem_id: params.problemId,
      p_attachment_type: params.evidenceType === 'before' ? 'BEFORE' : 'AFTER',
      p_file_name: `${params.evidenceType || 'after'}-proof.jpg`,
      p_file_path: uploadedPath,
      p_mime_type: uploadedMime,
      p_file_size_bytes: uploadedSize,
    });

    if (metaErr) {
      throw new Error(`Status updated, but evidence metadata registration failed: ${metaErr.message}`);
    }
  }

  return data as DbProblem;
}

export async function verifySupabaseProblemResolution(params: {
  collegeId: string;
  problemId: string;
  isFixed: boolean;
  feedback?: string;
  reopenPhoto?: File | Blob | string;
}): Promise<DbProblem> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client.rpc('reporter_confirm_problem', {
    p_problem_id: params.problemId,
    p_is_satisfied: params.isFixed,
    p_feedback: params.feedback ?? null,
  });

  if (error || !data) {
    throw new Error(error?.message || 'Failed to verify complaint resolution.');
  }

  if (!params.isFixed && params.reopenPhoto) {
    const blob = await resolvePhotoBlob(params.reopenPhoto);
    const uploaded = await uploadComplaintAttachment({
      file: blob,
      collegeId: params.collegeId,
      problemId: params.problemId,
      evidenceType: 'reopen',
    });

    await client.rpc('register_problem_attachment', {
      p_problem_id: params.problemId,
      p_attachment_type: 'REOPEN',
      p_file_name: 'reopen-evidence.jpg',
      p_file_path: uploaded.storagePath,
      p_mime_type: uploaded.mimeType,
      p_file_size_bytes: uploaded.sizeBytes,
    });
  }

  return data as DbProblem;
}

export async function assignSupabaseProblem(params: {
  problemId: string;
  assignedToUserId: string;
  teamId?: string | null;
  note?: string;
}): Promise<DbProblem> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client.rpc('assign_campus_problem', {
    p_problem_id: params.problemId,
    p_assigned_to_user_id: params.assignedToUserId,
    p_team_id: params.teamId ?? null,
    p_note: params.note ?? null,
  });

  if (error || !data) {
    throw new Error(error?.message || 'Failed to assign complaint.');
  }

  return data as DbProblem;
}

export async function addSupabaseComment(params: {
  problemId: string;
  comment: string;
  isInternalOnly: boolean;
}): Promise<DbProblemComment> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client.rpc('add_campus_comment', {
    p_problem_id: params.problemId,
    p_comment: params.comment,
    p_is_internal_only: params.isInternalOnly,
  });

  if (error || !data) {
    throw new Error(error?.message || 'Failed to post comment.');
  }

  return data as DbProblemComment;
}
