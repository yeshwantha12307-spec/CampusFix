-- ============================================================================
-- CampusFix AI — Phase 2 Transactional Workflow RPCs (005)
-- Execute AFTER 004_security_hardening.sql in Supabase Dashboard -> SQL Editor.
--
-- Cross-Migration Compatibility Guarantees:
--   * Zero client-controllable GUC bypasses (004 triggers inspect CURRENT_USER).
--   * All RPCs pin `SET search_path = pg_catalog, public, pg_temp`.
--   * Explicit NULL validation on all required and optional inputs.
--   * Row-level FOR UPDATE locks serialize concurrent workflow transitions.
--   * Idempotent repeated calls avoid duplicate history, audits, and alerts.
--   * Preserves exact signatures consumed by `complaintService.ts` & `adminService.ts`.
-- ============================================================================

-- 1. Submit Complaint (Atomic validation + routing + assignment + audit + alerts)
CREATE OR REPLACE FUNCTION public.submit_campus_problem(
  p_location_id uuid,
  p_category_id uuid,
  p_title character varying,
  p_description text,
  p_problem_type_id uuid DEFAULT NULL,
  p_asset_id uuid DEFAULT NULL,
  p_severity character varying DEFAULT 'MEDIUM',
  p_ai_suggested_severity character varying DEFAULT NULL,
  p_ai_confidence numeric DEFAULT NULL,
  p_ai_analysis_notes text DEFAULT NULL,
  p_responsible_team_id uuid DEFAULT NULL
)
RETURNS public.problems
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid uuid;
  v_user record;
  v_loc record;
  v_title character varying;
  v_description text;
  v_severity character varying;
  v_ai_severity character varying;
  v_ai_confidence numeric;
  v_ai_notes text;
  v_team_id uuid;
  v_assigned_staff_id uuid;
  v_assigned_staff_name character varying;
  v_ticket_id character varying;
  v_problem public.problems;
  v_staff_rec record;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication session required.';
  END IF;

  IF p_location_id IS NULL THEN
    RAISE EXCEPTION 'Campus location ID is required.';
  END IF;

  IF p_category_id IS NULL THEN
    RAISE EXCEPTION 'Problem category ID is required.';
  END IF;

  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authenticated CampusFix profile required to submit a problem.';
  END IF;

  SELECT u.id, u.college_id, u.email, u.full_name, u.role
  INTO v_user
  FROM public.users u
  WHERE u.id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reporter profile not found.';
  END IF;

  v_title := trim(COALESCE(p_title, ''));
  v_description := trim(COALESCE(p_description, ''));
  IF char_length(v_title) < 3 OR char_length(v_title) > 200 THEN
    RAISE EXCEPTION 'Title must be between 3 and 200 characters.';
  END IF;
  IF char_length(v_description) < 5 OR char_length(v_description) > 5000 THEN
    RAISE EXCEPTION 'Description must be between 5 and 5000 characters.';
  END IF;

  v_severity := upper(trim(COALESCE(p_severity, 'MEDIUM')));
  IF v_severity = '' THEN
    v_severity := 'MEDIUM';
  END IF;
  IF v_severity NOT IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') THEN
    RAISE EXCEPTION 'Invalid severity "%". Allowed values: LOW, MEDIUM, HIGH, CRITICAL.', p_severity;
  END IF;

  -- Treat client-supplied AI values strictly as untrusted advisory metadata
  v_ai_severity := upper(trim(COALESCE(p_ai_suggested_severity, '')));
  IF v_ai_severity NOT IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') THEN
    v_ai_severity := NULL;
  END IF;
  v_ai_confidence := CASE
    WHEN p_ai_confidence IS NULL THEN NULL
    ELSE LEAST(100, GREATEST(0, p_ai_confidence))
  END;
  v_ai_notes := left(NULLIF(trim(COALESCE(p_ai_analysis_notes, '')), ''), 2000);

  -- Validate location + active flag + college context
  SELECT l.id, l.location_type, COALESCE(l.is_active, TRUE) AS is_active, b.college_id, c.short_code
  INTO v_loc
  FROM public.locations l
  JOIN public.floors f ON f.id = l.floor_id
  JOIN public.buildings b ON b.id = f.building_id
  JOIN public.colleges c ON c.id = b.college_id
  WHERE l.id = p_location_id;

  IF NOT FOUND OR NOT v_loc.is_active THEN
    RAISE EXCEPTION 'Selected campus location does not exist or is inactive.';
  END IF;

  IF v_user.role <> 'SUPER_ADMIN' AND v_loc.college_id <> v_user.college_id THEN
    RAISE EXCEPTION 'Cannot report a problem for another college location.';
  END IF;

  -- Validate active category
  IF NOT EXISTS (
    SELECT 1 FROM public.problem_categories pc
    WHERE pc.id = p_category_id AND COALESCE(pc.is_active, TRUE) = TRUE
  ) THEN
    RAISE EXCEPTION 'Selected problem category does not exist or is inactive.';
  END IF;

  -- Validate problem type matches category and is active
  IF p_problem_type_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.problem_types pt
      WHERE pt.id = p_problem_type_id
        AND pt.category_id = p_category_id
        AND COALESCE(pt.is_active, TRUE) = TRUE
    ) THEN
      RAISE EXCEPTION 'Selected problem type is inactive or does not belong to the chosen category.';
    END IF;
  END IF;

  -- Validate asset belongs strictly to the selected location & same college
  IF p_asset_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.assets a
      JOIN public.locations l ON l.id = a.location_id
      JOIN public.floors f ON f.id = l.floor_id
      JOIN public.buildings b ON b.id = f.building_id
      WHERE a.id = p_asset_id
        AND a.location_id = p_location_id
        AND b.college_id = v_loc.college_id
    ) THEN
      RAISE EXCEPTION 'Selected asset does not belong to the chosen location and college.';
    END IF;
  END IF;

  -- Validate or derive responsible team belonging to the location's college
  IF p_responsible_team_id IS NOT NULL THEN
    SELECT rt.id INTO v_team_id
    FROM public.responsible_teams rt
    WHERE rt.id = p_responsible_team_id
      AND rt.college_id = v_loc.college_id
      AND COALESCE(rt.is_active, TRUE) = TRUE
    LIMIT 1;

    IF v_team_id IS NULL THEN
      RAISE EXCEPTION 'Specified responsible team does not belong to this college or is inactive.';
    END IF;
  ELSE
    SELECT rr.responsible_team_id INTO v_team_id
    FROM public.routing_rules rr
    JOIN public.responsible_teams rt ON rt.id = rr.responsible_team_id
    WHERE rr.college_id = v_loc.college_id
      AND COALESCE(rr.is_active, TRUE) = TRUE
      AND rt.college_id = v_loc.college_id
      AND COALESCE(rt.is_active, TRUE) = TRUE
      AND (rr.category_id IS NULL OR rr.category_id = p_category_id)
      AND (rr.location_type IS NULL OR rr.location_type = v_loc.location_type)
      AND (rr.severity IS NULL OR upper(rr.severity) = v_severity)
    ORDER BY
      (rr.category_id IS NOT NULL) DESC,
      (rr.location_type IS NOT NULL) DESC,
      (rr.severity IS NOT NULL) DESC,
      COALESCE(rr.priority, 10) ASC,
      rr.created_at ASC
    LIMIT 1;

    IF v_team_id IS NULL THEN
      SELECT rt.id INTO v_team_id
      FROM public.responsible_teams rt
      WHERE rt.college_id = v_loc.college_id
        AND COALESCE(rt.is_active, TRUE) = TRUE
      ORDER BY rt.name ASC
      LIMIT 1;
    END IF;
  END IF;

  IF v_team_id IS NULL THEN
    RAISE EXCEPTION 'No active responsible team is configured for this college.';
  END IF;

  SELECT u.id, u.full_name INTO v_assigned_staff_id, v_assigned_staff_name
  FROM public.users u
  WHERE u.college_id = v_loc.college_id
    AND u.responsible_team_id = v_team_id
    AND u.role IN ('RESPONSIBLE_STAFF', 'TECHNICIAN')
  ORDER BY u.created_at ASC
  LIMIT 1;

  v_ticket_id := format(
    'CF-%s-%s-%s',
    upper(COALESCE(v_loc.short_code, 'MAM')),
    to_char(NOW(), 'YYYY'),
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  );

  INSERT INTO public.problems (
    ticket_id,
    reporter_id,
    reporter_email,
    reporter_name,
    reporter_role,
    location_id,
    asset_id,
    category_id,
    problem_type_id,
    title,
    description,
    severity,
    ai_suggested_severity,
    ai_confidence,
    ai_analysis_notes,
    responsible_team_id,
    assigned_staff_id,
    assigned_staff_name,
    status,
    resolution_status,
    reporter_confirmation,
    reopened_count
  ) VALUES (
    v_ticket_id,
    v_user.id,
    v_user.email,
    v_user.full_name,
    v_user.role,
    p_location_id,
    p_asset_id,
    p_category_id,
    p_problem_type_id,
    v_title,
    v_description,
    v_severity,
    v_ai_severity,
    v_ai_confidence,
    v_ai_notes,
    v_team_id,
    v_assigned_staff_id,
    v_assigned_staff_name,
    CASE WHEN v_assigned_staff_id IS NOT NULL THEN 'ASSIGNED' ELSE 'SUBMITTED' END,
    'UNRESOLVED',
    'NOT_APPLICABLE',
    0
  )
  RETURNING * INTO v_problem;

  INSERT INTO public.problem_status_history (
    problem_id,
    previous_status,
    new_status,
    changed_by_user_id,
    changed_by_name,
    changed_by_role,
    note
  ) VALUES (
    v_problem.id,
    NULL,
    'SUBMITTED',
    v_user.id,
    v_user.full_name,
    v_user.role,
    'Complaint submitted and validated.'
  );

  IF v_assigned_staff_id IS NOT NULL THEN
    INSERT INTO public.problem_assignments (
      problem_id,
      assigned_by_user_id,
      assigned_to_user_id,
      team_id,
      note
    ) VALUES (
      v_problem.id,
      v_user.id,
      v_assigned_staff_id,
      v_team_id,
      'Initial automatic routing assignment.'
    );

    INSERT INTO public.problem_status_history (
      problem_id,
      previous_status,
      new_status,
      changed_by_user_id,
      changed_by_name,
      changed_by_role,
      note
    ) VALUES (
      v_problem.id,
      'SUBMITTED',
      'ASSIGNED',
      v_user.id,
      v_user.full_name,
      v_user.role,
      format('Automatically assigned to %s.', v_assigned_staff_name)
    );
  END IF;

  INSERT INTO public.audit_logs (
    user_id,
    user_email,
    action,
    resource_type,
    resource_id,
    details
  ) VALUES (
    v_user.id,
    v_user.email,
    'PROBLEM_CREATED',
    'problems',
    v_problem.id::text,
    jsonb_build_object(
      'ticket_id', v_problem.ticket_id,
      'severity', v_problem.severity,
      'responsible_team_id', v_team_id,
      'assigned_staff_id', v_assigned_staff_id
    )
  );

  INSERT INTO public.notifications (user_id, problem_id, ticket_id, title, message, notification_type)
  VALUES (
    v_user.id,
    v_problem.id,
    v_problem.ticket_id,
    'Complaint Submitted',
    format('Ticket %s has been submitted and routed for review.', v_problem.ticket_id),
    'status_change'
  );

  FOR v_staff_rec IN
    SELECT DISTINCT u.id
    FROM public.users u
    WHERE u.college_id = v_loc.college_id
      AND u.id <> v_user.id
      AND (
        (u.responsible_team_id = v_team_id AND u.role IN ('RESPONSIBLE_STAFF', 'TECHNICIAN'))
        OR u.role IN ('IT_ADMIN', 'COORDINATOR', 'HOD')
      )
  LOOP
    INSERT INTO public.notifications (user_id, problem_id, ticket_id, title, message, notification_type)
    VALUES (
      v_staff_rec.id,
      v_problem.id,
      v_problem.ticket_id,
      format('New %s Issue: %s', v_problem.severity, v_problem.ticket_id),
      format('"%s" requires attention.', v_problem.title),
      CASE WHEN v_problem.severity IN ('CRITICAL', 'HIGH') THEN 'urgent_alert' ELSE 'assignment' END
    );
  END LOOP;

  RETURN v_problem;
END;
$$;

-- 2. Assign / Reassign Complaint (Coordinator / HOD / IT_ADMIN / SUPER_ADMIN only)
CREATE OR REPLACE FUNCTION public.assign_campus_problem(
  p_problem_id uuid,
  p_assigned_to_user_id uuid,
  p_team_id uuid DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS public.problems
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid uuid;
  v_actor record;
  v_problem public.problems;
  v_target record;
  v_problem_college uuid;
  v_effective_team uuid;
  v_prev_status character varying;
  v_next_status character varying;
  v_note text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication session required.';
  END IF;

  IF p_problem_id IS NULL THEN
    RAISE EXCEPTION 'Complaint ID is required.';
  END IF;

  IF p_assigned_to_user_id IS NULL THEN
    RAISE EXCEPTION 'Target assignee ID is required.';
  END IF;

  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL OR NOT public.auth_is_coordinator() THEN
    RAISE EXCEPTION 'Only coordinators, HODs, or admins may assign complaints.';
  END IF;

  SELECT u.id, u.college_id, u.email, u.full_name, u.role INTO v_actor
  FROM public.users u WHERE u.id = v_uid;

  SELECT * INTO v_problem
  FROM public.problems
  WHERE id = p_problem_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complaint not found.';
  END IF;

  v_prev_status := upper(trim(v_problem.status));
  IF v_prev_status IN ('CLOSED', 'CONFIRMED', 'REJECTED') THEN
    RAISE EXCEPTION 'Closed, confirmed, or rejected complaints cannot be reassigned.';
  END IF;

  IF v_prev_status IN ('RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION') THEN
    RAISE EXCEPTION 'Complaints in % status cannot be reassigned until confirmed or reopened by the reporter.', v_prev_status;
  END IF;

  IF v_prev_status NOT IN ('REPORTED', 'SUBMITTED', 'ASSIGNED', 'REOPENED', 'ACCEPTED', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Complaints in % status cannot be reassigned.', v_prev_status;
  END IF;

  v_problem_college := public.problem_college_id(p_problem_id);
  IF v_problem_college IS NULL THEN
    RAISE EXCEPTION 'Complaint college context could not be resolved.';
  END IF;

  IF v_actor.role <> 'SUPER_ADMIN' AND v_problem_college <> v_actor.college_id THEN
    RAISE EXCEPTION 'Cross-college assignment is prohibited.';
  END IF;

  SELECT u.id, u.college_id, u.full_name, u.role, u.responsible_team_id INTO v_target
  FROM public.users u
  WHERE u.id = p_assigned_to_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target assignee user not found.';
  END IF;

  IF v_target.college_id <> v_problem_college THEN
    RAISE EXCEPTION 'Target assignee must belong to the same college.';
  END IF;

  IF v_target.role NOT IN ('RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN') THEN
    RAISE EXCEPTION 'Target user role "%" is not eligible for complaint assignment.', v_target.role;
  END IF;

  IF p_team_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.responsible_teams rt
      WHERE rt.id = p_team_id
        AND rt.college_id = v_problem_college
        AND COALESCE(rt.is_active, TRUE) = TRUE
    ) THEN
      RAISE EXCEPTION 'Specified team is invalid, inactive, or belongs to another college.';
    END IF;

    IF v_target.responsible_team_id IS NOT NULL AND v_target.responsible_team_id <> p_team_id THEN
      RAISE EXCEPTION 'Target assignee belongs to a different responsible team.';
    END IF;
  END IF;

  IF p_team_id IS NULL AND v_target.responsible_team_id IS NULL AND v_problem.responsible_team_id IS NULL THEN
    RAISE EXCEPTION 'A valid responsible team is required for complaint assignment.';
  END IF;

  v_effective_team := COALESCE(p_team_id, v_target.responsible_team_id, v_problem.responsible_team_id);

  IF v_effective_team IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.responsible_teams rt
    WHERE rt.id = v_effective_team
      AND rt.college_id = v_problem_college
      AND COALESCE(rt.is_active, TRUE) = TRUE
  ) THEN
    RAISE EXCEPTION 'Effective responsible team must be active and belong to this college.';
  END IF;

  v_note := left(NULLIF(trim(COALESCE(p_note, '')), ''), 1000);
  v_next_status := 'ASSIGNED';

  -- Idempotent repeat check: avoid duplicate notifications/history if already ASSIGNED identically
  IF v_problem.assigned_staff_id = v_target.id
     AND v_problem.responsible_team_id = v_effective_team
     AND v_prev_status = 'ASSIGNED'
     AND v_note IS NULL THEN
    RETURN v_problem;
  END IF;

  UPDATE public.problems
  SET assigned_staff_id = v_target.id,
      assigned_staff_name = v_target.full_name,
      responsible_team_id = v_effective_team,
      status = v_next_status,
      resolution_status = 'UNRESOLVED',
      reporter_confirmation = CASE
        WHEN reporter_confirmation = 'PENDING' THEN 'NOT_APPLICABLE'
        ELSE reporter_confirmation
      END,
      resolution_notes = NULL,
      resolution_proof_url = NULL,
      resolved_at = NULL,
      resolved_by_staff_name = NULL,
      updated_at = NOW()
  WHERE id = p_problem_id
  RETURNING * INTO v_problem;

  INSERT INTO public.problem_assignments (
    problem_id,
    assigned_by_user_id,
    assigned_to_user_id,
    team_id,
    note
  ) VALUES (
    p_problem_id,
    v_actor.id,
    v_target.id,
    v_effective_team,
    COALESCE(v_note, format('Assigned to %s', v_target.full_name))
  );

  INSERT INTO public.problem_status_history (
    problem_id,
    previous_status,
    new_status,
    changed_by_user_id,
    changed_by_name,
    changed_by_role,
    note
  ) VALUES (
    p_problem_id,
    v_prev_status,
    v_next_status,
    v_actor.id,
    v_actor.full_name,
    v_actor.role,
    trim(format('Assigned to %s. %s', v_target.full_name, COALESCE(v_note, '')))
  );

  INSERT INTO public.audit_logs (user_id, user_email, action, resource_type, resource_id, details)
  VALUES (
    v_actor.id,
    v_actor.email,
    'PROBLEM_ASSIGNED',
    'problems',
    p_problem_id::text,
    jsonb_build_object(
      'assigned_to_user_id', v_target.id,
      'assigned_staff_name', v_target.full_name,
      'team_id', v_effective_team,
      'note', v_note
    )
  );

  IF v_target.id <> v_actor.id THEN
    INSERT INTO public.notifications (user_id, problem_id, ticket_id, title, message, notification_type)
    VALUES (
      v_target.id,
      v_problem.id,
      v_problem.ticket_id,
      format('New Assignment: %s', v_problem.ticket_id),
      format('You have been assigned "%s" by %s.', v_problem.title, v_actor.full_name),
      'assignment'
    );
  END IF;

  RETURN v_problem;
END;
$$;

-- 3. Staff Transition Problem (Locked, explicit transition map, validated evidence)
CREATE OR REPLACE FUNCTION public.staff_transition_problem(
  p_problem_id uuid,
  p_new_status character varying,
  p_note text DEFAULT NULL,
  p_resolution_notes text DEFAULT NULL,
  p_resolution_proof_url text DEFAULT NULL
)
RETURNS public.problems
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid uuid;
  v_actor record;
  v_problem public.problems;
  v_prev_status character varying;
  v_next_status character varying;
  v_problem_college uuid;
  v_res_notes text;
  v_proof_path text;
  v_note text;
  v_transition_allowed boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication session required.';
  END IF;

  IF p_problem_id IS NULL THEN
    RAISE EXCEPTION 'Complaint ID is required.';
  END IF;

  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL OR NOT public.auth_is_staff() THEN
    RAISE EXCEPTION 'Only authorized staff may transition complaint status.';
  END IF;

  SELECT u.id, u.college_id, u.email, u.full_name, u.role, u.responsible_team_id
  INTO v_actor
  FROM public.users u
  WHERE u.id = v_uid;

  SELECT * INTO v_problem
  FROM public.problems
  WHERE id = p_problem_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complaint not found.';
  END IF;

  v_problem_college := public.problem_college_id(p_problem_id);
  IF v_actor.role <> 'SUPER_ADMIN' AND v_problem_college <> v_actor.college_id THEN
    RAISE EXCEPTION 'Cross-college operation is prohibited.';
  END IF;

  IF v_actor.role NOT IN ('IT_ADMIN', 'SUPER_ADMIN', 'COORDINATOR', 'HOD')
     AND v_problem.assigned_staff_id IS DISTINCT FROM v_actor.id
     AND (
       v_actor.responsible_team_id IS NULL
       OR v_problem.responsible_team_id IS DISTINCT FROM v_actor.responsible_team_id
     ) THEN
    RAISE EXCEPTION 'Staff may only transition complaints assigned to themselves or their active team.';
  END IF;

  v_prev_status := upper(trim(v_problem.status));
  v_next_status := upper(trim(COALESCE(p_new_status, '')));

  IF v_prev_status IN ('CLOSED', 'CONFIRMED', 'REJECTED') THEN
    RAISE EXCEPTION 'Closed, confirmed, or rejected complaints cannot be modified.';
  END IF;

  IF v_next_status NOT IN ('ACCEPTED', 'IN_PROGRESS', 'RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION') THEN
    RAISE EXCEPTION 'Invalid staff status target: "%".', p_new_status;
  END IF;

  v_note := left(NULLIF(trim(COALESCE(p_note, '')), ''), 2000);
  v_res_notes := left(NULLIF(trim(COALESCE(p_resolution_notes, '')), ''), 4000);
  v_proof_path := NULLIF(trim(COALESCE(p_resolution_proof_url, '')), '');

  -- Only the assigned staff member may accept an assigned complaint (unassigned complaints may be accepted by active team staff)
  IF v_next_status = 'ACCEPTED' THEN
    IF v_problem.assigned_staff_id IS NOT NULL AND v_problem.assigned_staff_id <> v_actor.id THEN
      RAISE EXCEPTION 'Only the assigned staff member may accept this complaint.';
    END IF;
  END IF;

  -- Enforce strict assigned_staff_id ownership for non-coordinator/non-admin staff on IN_PROGRESS, RESOLVED_BY_STAFF, and AWAITING_CONFIRMATION
  IF v_next_status IN ('IN_PROGRESS', 'RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION')
     AND v_actor.role NOT IN ('IT_ADMIN', 'SUPER_ADMIN', 'COORDINATOR', 'HOD')
     AND v_problem.assigned_staff_id IS DISTINCT FROM v_actor.id THEN
    RAISE EXCEPTION 'Only the assigned staff member (or an authorized coordinator/admin) may progress or resolve this complaint.';
  END IF;

  -- Idempotent repeat check when already in the target status and no new evidence is attached
  IF v_prev_status = v_next_status AND v_proof_path IS NULL THEN
    RETURN v_problem;
  END IF;

  -- Explicit previous -> next transition state machine
  v_transition_allowed := (
    (v_next_status = 'ACCEPTED' AND v_prev_status IN ('REPORTED', 'SUBMITTED', 'ASSIGNED', 'REOPENED'))
    OR (v_next_status = 'IN_PROGRESS' AND v_prev_status = 'ACCEPTED')
    OR (v_next_status = 'RESOLVED_BY_STAFF' AND v_prev_status = 'IN_PROGRESS')
    OR (v_next_status = 'AWAITING_CONFIRMATION' AND v_prev_status = 'RESOLVED_BY_STAFF')
  );

  IF NOT v_transition_allowed THEN
    RAISE EXCEPTION 'Invalid workflow transition from % to %.', v_prev_status, v_next_status;
  END IF;

  IF v_next_status = 'RESOLVED_BY_STAFF' THEN
    IF v_res_notes IS NULL OR char_length(v_res_notes) < 3 THEN
      RAISE EXCEPTION 'Resolution notes (at least 3 characters) are required when completing work.';
    END IF;
    IF v_proof_path IS NULL THEN
      RAISE EXCEPTION 'After-repair evidence photo is required when marking a complaint resolved.';
    END IF;
  END IF;

  IF v_next_status = 'AWAITING_CONFIRMATION' THEN
    IF COALESCE(v_res_notes, v_problem.resolution_notes) IS NULL
       OR char_length(COALESCE(v_res_notes, v_problem.resolution_notes)) < 3 THEN
      RAISE EXCEPTION 'Resolution notes are required before awaiting reporter confirmation.';
    END IF;
    IF COALESCE(v_proof_path, v_problem.resolution_proof_url) IS NULL THEN
      RAISE EXCEPTION 'Resolution evidence photo is required before awaiting reporter confirmation.';
    END IF;
  END IF;

  IF v_proof_path IS NOT NULL THEN
    IF v_proof_path LIKE '%..%'
       OR v_proof_path LIKE '/%'
       OR v_proof_path LIKE '%/'
       OR v_proof_path LIKE '%//%'
       OR array_length(string_to_array(v_proof_path, '/'), 1) <> 4
       OR v_proof_path NOT LIKE (v_problem_college::text || '/' || p_problem_id::text || '/%')
       OR (v_next_status = 'IN_PROGRESS' AND v_proof_path NOT LIKE '%/before/%')
       OR (v_next_status IN ('RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION') AND v_proof_path NOT LIKE '%/after/%')
       OR (v_proof_path NOT LIKE '%/before/%' AND v_proof_path NOT LIKE '%/after/%') THEN
      RAISE EXCEPTION 'Evidence path must reference a valid before/after folder for this complaint.';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM storage.objects o
      WHERE o.bucket_id = 'ticket-attachments'
        AND o.name = v_proof_path
        AND (
          o.owner_id = auth.uid()::text
          OR (o.owner_id IS NULL AND o.owner = auth.uid())
          OR v_actor.role IN ('IT_ADMIN', 'SUPER_ADMIN')
        )
    ) THEN
      RAISE EXCEPTION 'Referenced evidence file does not exist or is not owned by the uploader in ticket-attachments.';
    END IF;
  END IF;

  UPDATE public.problems
  SET status = v_next_status,
      assigned_staff_id = COALESCE(assigned_staff_id, v_actor.id),
      assigned_staff_name = COALESCE(assigned_staff_name, v_actor.full_name),
      resolution_status = CASE
        WHEN v_next_status IN ('RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION') THEN 'RESOLVED_PENDING_CONFIRMATION'
        ELSE 'UNRESOLVED'
      END,
      reporter_confirmation = CASE
        WHEN v_next_status = 'AWAITING_CONFIRMATION' THEN 'PENDING'
        WHEN v_next_status = 'ACCEPTED' AND reporter_confirmation = 'REOPENED' THEN 'NOT_APPLICABLE'
        ELSE reporter_confirmation
      END,
      resolution_notes = COALESCE(v_res_notes, resolution_notes),
      resolution_proof_url = CASE
        WHEN v_next_status IN ('RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION') AND v_proof_path IS NOT NULL THEN v_proof_path
        ELSE resolution_proof_url
      END,
      resolved_at = CASE
        WHEN v_next_status IN ('RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION') THEN COALESCE(resolved_at, NOW())
        ELSE resolved_at
      END,
      resolved_by_staff_name = CASE
        WHEN v_next_status IN ('RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION') THEN COALESCE(resolved_by_staff_name, v_actor.full_name)
        ELSE resolved_by_staff_name
      END,
      updated_at = NOW()
  WHERE id = p_problem_id
  RETURNING * INTO v_problem;

  INSERT INTO public.problem_status_history (
    problem_id,
    previous_status,
    new_status,
    changed_by_user_id,
    changed_by_name,
    changed_by_role,
    note
  ) VALUES (
    p_problem_id,
    v_prev_status,
    v_next_status,
    v_actor.id,
    v_actor.full_name,
    v_actor.role,
    COALESCE(v_note, v_res_notes, format('Updated to %s', v_next_status))
  );

  INSERT INTO public.audit_logs (user_id, user_email, action, resource_type, resource_id, details)
  VALUES (
    v_actor.id,
    v_actor.email,
    'PROBLEM_STATUS_UPDATED',
    'problems',
    p_problem_id::text,
    jsonb_build_object(
      'previous_status', v_prev_status,
      'new_status', v_next_status,
      'note', v_note,
      'has_evidence', v_proof_path IS NOT NULL
    )
  );

  IF v_problem.reporter_id <> v_actor.id THEN
    INSERT INTO public.notifications (user_id, problem_id, ticket_id, title, message, notification_type)
    VALUES (
      v_problem.reporter_id,
      v_problem.id,
      v_problem.ticket_id,
      CASE
        WHEN v_next_status IN ('AWAITING_CONFIRMATION', 'RESOLVED_BY_STAFF') THEN 'Resolution Ready for Verification'
        ELSE format('Ticket %s In Progress', v_problem.ticket_id)
      END,
      CASE
        WHEN v_next_status IN ('AWAITING_CONFIRMATION', 'RESOLVED_BY_STAFF')
          THEN format('%s marked "%s" completed. Please confirm whether the issue is fixed.', v_actor.full_name, v_problem.title)
        ELSE format('%s updated ticket %s to %s.', v_actor.full_name, v_problem.ticket_id, v_next_status)
      END,
      CASE
        WHEN v_next_status IN ('AWAITING_CONFIRMATION', 'RESOLVED_BY_STAFF') THEN 'verification_request'
        ELSE 'status_change'
      END
    );
  END IF;

  RETURN v_problem;
END;
$$;

-- 4. Reporter Verify / Reopen Problem (Row-locked, anti-race, strictly reporter-only)
CREATE OR REPLACE FUNCTION public.reporter_confirm_problem(
  p_problem_id uuid,
  p_is_satisfied boolean,
  p_feedback text DEFAULT NULL
)
RETURNS public.problems
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid uuid;
  v_actor record;
  v_problem public.problems;
  v_problem_college uuid;
  v_prev_status character varying;
  v_next_status character varying;
  v_feedback text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication session required.';
  END IF;

  IF p_problem_id IS NULL THEN
    RAISE EXCEPTION 'Complaint ID is required.';
  END IF;

  IF p_is_satisfied IS NULL THEN
    RAISE EXCEPTION 'Confirmation decision (p_is_satisfied) is required.';
  END IF;

  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authenticated profile required.';
  END IF;

  SELECT u.id, u.college_id, u.email, u.full_name, u.role INTO v_actor
  FROM public.users u WHERE u.id = v_uid;

  v_feedback := NULLIF(trim(COALESCE(p_feedback, '')), '');
  IF v_feedback IS NOT NULL AND char_length(v_feedback) > 2000 THEN
    RAISE EXCEPTION 'Feedback cannot exceed 2000 characters.';
  END IF;

  IF NOT p_is_satisfied AND (v_feedback IS NULL OR char_length(v_feedback) < 3) THEN
    RAISE EXCEPTION 'A reason (at least 3 characters) is required when reopening a complaint.';
  END IF;

  SELECT * INTO v_problem
  FROM public.problems
  WHERE id = p_problem_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complaint not found.';
  END IF;

  v_problem_college := public.problem_college_id(p_problem_id);
  IF v_actor.role <> 'SUPER_ADMIN' AND v_problem_college <> v_actor.college_id THEN
    RAISE EXCEPTION 'Cross-college operation is prohibited.';
  END IF;

  IF v_problem.reporter_id <> v_actor.id THEN
    RAISE EXCEPTION 'Only the original reporter may confirm or reopen this complaint.';
  END IF;

  IF v_problem.status NOT IN ('AWAITING_CONFIRMATION', 'RESOLVED_BY_STAFF')
     OR v_problem.reporter_confirmation = 'CONFIRMED' THEN
    RAISE EXCEPTION 'This complaint is not awaiting reporter confirmation.';
  END IF;

  v_prev_status := v_problem.status;
  v_next_status := CASE WHEN p_is_satisfied THEN 'CONFIRMED' ELSE 'REOPENED' END;

  UPDATE public.problems
  SET status = v_next_status,
      resolution_status = CASE WHEN p_is_satisfied THEN 'CONFIRMED_RESOLVED' ELSE 'UNRESOLVED' END,
      reporter_confirmation = CASE WHEN p_is_satisfied THEN 'CONFIRMED' ELSE 'REOPENED' END,
      confirmation_feedback = v_feedback,
      confirmed_at = CASE WHEN p_is_satisfied THEN NOW() ELSE NULL END,
      -- Clear stale resolution data on reopen while preserving all history/attachments/confirmations
      resolution_notes = CASE WHEN p_is_satisfied THEN resolution_notes ELSE NULL END,
      resolution_proof_url = CASE WHEN p_is_satisfied THEN resolution_proof_url ELSE NULL END,
      resolved_at = CASE WHEN p_is_satisfied THEN resolved_at ELSE NULL END,
      resolved_by_staff_name = CASE WHEN p_is_satisfied THEN resolved_by_staff_name ELSE NULL END,
      reopened_count = CASE
        WHEN p_is_satisfied THEN COALESCE(reopened_count, 0)
        ELSE COALESCE(reopened_count, 0) + 1
      END,
      updated_at = NOW()
  WHERE id = p_problem_id
  RETURNING * INTO v_problem;

  INSERT INTO public.reporter_confirmations (
    problem_id,
    reporter_id,
    is_satisfied,
    feedback,
    previous_status,
    resulting_status
  ) VALUES (
    p_problem_id,
    v_actor.id,
    p_is_satisfied,
    v_feedback,
    v_prev_status,
    v_next_status
  );

  INSERT INTO public.problem_status_history (
    problem_id,
    previous_status,
    new_status,
    changed_by_user_id,
    changed_by_name,
    changed_by_role,
    note
  ) VALUES (
    p_problem_id,
    v_prev_status,
    v_next_status,
    v_actor.id,
    v_actor.full_name,
    v_actor.role,
    COALESCE(v_feedback, CASE WHEN p_is_satisfied THEN 'Reporter confirmed fixed.' ELSE 'Reporter reopened complaint.' END)
  );

  INSERT INTO public.audit_logs (user_id, user_email, action, resource_type, resource_id, details)
  VALUES (
    v_actor.id,
    v_actor.email,
    CASE WHEN p_is_satisfied THEN 'PROBLEM_CONFIRMED' ELSE 'PROBLEM_REOPENED' END,
    'problems',
    p_problem_id::text,
    jsonb_build_object('is_satisfied', p_is_satisfied, 'feedback', v_feedback)
  );

  IF v_problem.assigned_staff_id IS NOT NULL AND v_problem.assigned_staff_id <> v_actor.id THEN
    INSERT INTO public.notifications (user_id, problem_id, ticket_id, title, message, notification_type)
    VALUES (
      v_problem.assigned_staff_id,
      v_problem.id,
      v_problem.ticket_id,
      CASE WHEN p_is_satisfied THEN format('Verified Closed: %s', v_problem.ticket_id) ELSE format('REOPENED: %s', v_problem.ticket_id) END,
      CASE WHEN p_is_satisfied
        THEN format('%s confirmed resolution of "%s".', v_actor.full_name, v_problem.title)
        ELSE format('%s reopened "%s". Reason: %s', v_actor.full_name, v_problem.title, COALESCE(v_feedback, 'Issue persists'))
      END,
      CASE WHEN p_is_satisfied THEN 'resolution' ELSE 'reopened' END
    );
  END IF;

  RETURN v_problem;
END;
$$;

-- 5. Add Comment (Derives author from verified profile; enforces non-NULL team & internal guard)
CREATE OR REPLACE FUNCTION public.add_campus_comment(
  p_problem_id uuid,
  p_comment text,
  p_is_internal_only boolean DEFAULT FALSE
)
RETURNS public.problem_comments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid uuid;
  v_actor record;
  v_problem public.problems;
  v_comment public.problem_comments;
  v_trimmed text;
  v_is_internal boolean;
  v_can_comment boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication session required.';
  END IF;

  IF p_problem_id IS NULL THEN
    RAISE EXCEPTION 'Complaint ID is required.';
  END IF;

  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authenticated profile required.';
  END IF;

  v_trimmed := trim(COALESCE(p_comment, ''));
  IF char_length(v_trimmed) < 1 OR char_length(v_trimmed) > 4000 THEN
    RAISE EXCEPTION 'Comment must be between 1 and 4000 characters.';
  END IF;

  v_is_internal := COALESCE(p_is_internal_only, FALSE);

  SELECT u.id, u.college_id, u.email, u.full_name, u.role, u.responsible_team_id
  INTO v_actor
  FROM public.users u
  WHERE u.id = v_uid;

  SELECT * INTO v_problem FROM public.problems WHERE id = p_problem_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complaint not found.';
  END IF;

  IF v_actor.role <> 'SUPER_ADMIN' AND public.problem_college_id(p_problem_id) <> v_actor.college_id THEN
    RAISE EXCEPTION 'Cross-college comment is prohibited.';
  END IF;

  IF v_is_internal AND NOT public.auth_is_staff() THEN
    RAISE EXCEPTION 'Only staff may post internal-only comments.';
  END IF;

  v_can_comment := (
    v_actor.role = 'SUPER_ADMIN'
    OR v_actor.role IN ('IT_ADMIN', 'COORDINATOR', 'HOD')
    OR v_problem.reporter_id = v_actor.id
    OR v_problem.assigned_staff_id = v_actor.id
    OR (
      v_actor.role IN ('RESPONSIBLE_STAFF', 'TECHNICIAN')
      AND v_actor.responsible_team_id IS NOT NULL
      AND v_problem.responsible_team_id = v_actor.responsible_team_id
    )
  );

  IF NOT v_can_comment THEN
    RAISE EXCEPTION 'Unauthorized to comment on this complaint.';
  END IF;

  INSERT INTO public.problem_comments (
    problem_id,
    user_id,
    author_name,
    author_role,
    comment,
    is_internal_only
  ) VALUES (
    p_problem_id,
    v_actor.id,
    v_actor.full_name,
    v_actor.role,
    v_trimmed,
    v_is_internal
  )
  RETURNING * INTO v_comment;

  INSERT INTO public.audit_logs (user_id, user_email, action, resource_type, resource_id, details)
  VALUES (
    v_actor.id,
    v_actor.email,
    CASE WHEN v_is_internal THEN 'INTERNAL_COMMENT_ADDED' ELSE 'COMMENT_ADDED' END,
    'problem_comments',
    v_comment.id::text,
    jsonb_build_object('problem_id', p_problem_id, 'is_internal_only', v_is_internal)
  );

  IF NOT v_is_internal AND v_actor.id <> v_problem.reporter_id THEN
    INSERT INTO public.notifications (user_id, problem_id, ticket_id, title, message, notification_type)
    VALUES (
      v_problem.reporter_id,
      v_problem.id,
      v_problem.ticket_id,
      format('Update on %s', v_problem.ticket_id),
      format('%s commented: %s', v_actor.full_name, left(v_trimmed, 140)),
      'status_change'
    );
  END IF;

  RETURN v_comment;
END;
$$;

-- 6. Register Attachment Metadata (Verifies access, role-evidence match & storage object)
CREATE OR REPLACE FUNCTION public.register_problem_attachment(
  p_problem_id uuid,
  p_attachment_type character varying,
  p_file_name character varying,
  p_file_path text,
  p_mime_type character varying,
  p_file_size_bytes integer
)
RETURNS public.attachments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid uuid;
  v_actor record;
  v_problem public.problems;
  v_problem_college uuid;
  v_att_type character varying;
  v_file_name character varying;
  v_file_path text;
  v_can_attach boolean;
  v_attachment public.attachments;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication session required.';
  END IF;

  IF p_problem_id IS NULL THEN
    RAISE EXCEPTION 'Complaint ID is required.';
  END IF;

  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authenticated profile required.';
  END IF;

  SELECT u.id, u.college_id, u.email, u.role, u.responsible_team_id
  INTO v_actor
  FROM public.users u
  WHERE u.id = v_uid;

  SELECT * INTO v_problem FROM public.problems WHERE id = p_problem_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complaint not found.';
  END IF;

  v_problem_college := public.problem_college_id(p_problem_id);
  IF v_actor.role <> 'SUPER_ADMIN' AND v_problem_college <> v_actor.college_id THEN
    RAISE EXCEPTION 'Cross-college attachment registration is prohibited.';
  END IF;

  v_can_attach := (
    v_actor.role = 'SUPER_ADMIN'
    OR v_actor.role IN ('IT_ADMIN', 'COORDINATOR', 'HOD')
    OR v_problem.reporter_id = v_actor.id
    OR v_problem.assigned_staff_id = v_actor.id
    OR (
      v_actor.role IN ('RESPONSIBLE_STAFF', 'TECHNICIAN')
      AND v_actor.responsible_team_id IS NOT NULL
      AND v_problem.responsible_team_id = v_actor.responsible_team_id
    )
  );

  IF NOT v_can_attach THEN
    RAISE EXCEPTION 'Unauthorized to attach evidence to this complaint.';
  END IF;

  v_att_type := upper(trim(COALESCE(p_attachment_type, '')));
  IF v_att_type NOT IN ('INITIAL', 'BEFORE', 'AFTER', 'REOPEN', 'COMMENT') THEN
    RAISE EXCEPTION 'Invalid attachment type "%".', p_attachment_type;
  END IF;

  -- Non-staff or unrelated reporters cannot register repair proof ('BEFORE' / 'AFTER')
  IF v_att_type IN ('BEFORE', 'AFTER') THEN
    IF NOT (
      v_actor.role IN ('SUPER_ADMIN', 'IT_ADMIN', 'COORDINATOR', 'HOD')
      OR v_problem.assigned_staff_id = v_actor.id
      OR (
        v_actor.role IN ('RESPONSIBLE_STAFF', 'TECHNICIAN')
        AND v_actor.responsible_team_id IS NOT NULL
        AND v_problem.responsible_team_id = v_actor.responsible_team_id
      )
    ) THEN
      RAISE EXCEPTION 'Only assigned or team staff, coordinators, or admins may register BEFORE or AFTER repair evidence.';
    END IF;
  ELSIF v_att_type = 'REOPEN' THEN
    IF NOT (v_problem.reporter_id = v_actor.id OR v_actor.role IN ('IT_ADMIN', 'SUPER_ADMIN')) THEN
      RAISE EXCEPTION 'Only the complaint reporter or an administrator may register REOPEN evidence.';
    END IF;
  END IF;

  v_file_name := trim(COALESCE(p_file_name, ''));
  IF char_length(v_file_name) < 1 OR char_length(v_file_name) > 255 OR v_file_name ~ '[/\\]' THEN
    RAISE EXCEPTION 'Invalid attachment file name.';
  END IF;

  IF p_mime_type IS NULL OR p_mime_type NOT IN ('image/jpeg', 'image/png', 'image/webp') THEN
    RAISE EXCEPTION 'Unsupported attachment MIME type.';
  END IF;

  IF p_file_size_bytes IS NULL OR p_file_size_bytes <= 0 OR p_file_size_bytes > 5242880 THEN
    RAISE EXCEPTION 'Attachment size must be between 1 byte and 5 MB.';
  END IF;

  v_file_path := trim(COALESCE(p_file_path, ''));
  IF v_file_path = ''
     OR v_file_path LIKE '%..%'
     OR v_file_path LIKE '/%'
     OR v_file_path LIKE '%/'
     OR v_file_path LIKE '%//%'
     OR array_length(string_to_array(v_file_path, '/'), 1) <> 4
     OR v_file_path NOT LIKE (v_problem_college::text || '/' || p_problem_id::text || '/' || lower(v_att_type) || '/%') THEN
    RAISE EXCEPTION 'Attachment storage path does not match the expected complaint folder structure.';
  END IF;

  -- Idempotent check: return existing row if the same uploader retries registration
  SELECT * INTO v_attachment
  FROM public.attachments a
  WHERE a.problem_id = p_problem_id
    AND a.file_path = v_file_path
  LIMIT 1;

  IF FOUND THEN
    IF v_attachment.uploaded_by_user_id = v_actor.id THEN
      RETURN v_attachment;
    END IF;
    RAISE EXCEPTION 'This storage object is already registered by another user.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'ticket-attachments'
      AND o.name = v_file_path
      AND (
        o.owner_id = auth.uid()::text
        OR (o.owner_id IS NULL AND o.owner = auth.uid())
        OR v_actor.role IN ('IT_ADMIN', 'SUPER_ADMIN')
      )
  ) THEN
    RAISE EXCEPTION 'Uploaded object could not be verified in private bucket ticket-attachments.';
  END IF;

  INSERT INTO public.attachments (
    problem_id,
    uploaded_by_user_id,
    attachment_type,
    file_name,
    file_path,
    mime_type,
    file_size_bytes
  ) VALUES (
    p_problem_id,
    v_actor.id,
    v_att_type,
    v_file_name,
    v_file_path,
    p_mime_type,
    p_file_size_bytes
  )
  RETURNING * INTO v_attachment;

  INSERT INTO public.audit_logs (user_id, user_email, action, resource_type, resource_id, details)
  VALUES (
    v_actor.id,
    v_actor.email,
    'ATTACHMENT_UPLOADED',
    'attachments',
    v_attachment.id::text,
    jsonb_build_object(
      'problem_id', p_problem_id,
      'attachment_type', v_att_type,
      'mime_type', p_mime_type,
      'file_path', v_file_path
    )
  );

  RETURN v_attachment;
END;
$$;

-- 7. Trusted Admin User Account & Role Management RPC
DROP FUNCTION IF EXISTS public.admin_update_user_account(uuid, character varying, uuid, uuid);
CREATE OR REPLACE FUNCTION public.admin_update_user_account(
  p_target_user_id uuid,
  p_role character varying,
  p_department_id uuid DEFAULT NULL,
  p_responsible_team_id uuid DEFAULT NULL,
  p_clear_department boolean DEFAULT FALSE,
  p_clear_responsible_team boolean DEFAULT FALSE
)
RETURNS public.users
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid uuid;
  v_actor record;
  v_target public.users;
  v_next_role character varying;
  v_next_dept uuid;
  v_next_team uuid;
  v_prev_role character varying;
  v_prev_dept uuid;
  v_prev_team uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication session required.';
  END IF;

  IF p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'Target user ID is required.';
  END IF;

  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL OR NOT public.auth_is_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required.';
  END IF;

  SELECT u.id, u.college_id, u.email, u.role INTO v_actor
  FROM public.users u WHERE u.id = v_uid;

  SELECT * INTO v_target
  FROM public.users
  WHERE id = p_target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target user not found.';
  END IF;

  IF v_actor.role <> 'SUPER_ADMIN' AND v_target.college_id <> v_actor.college_id THEN
    RAISE EXCEPTION 'IT_ADMIN cannot manage users from another college.';
  END IF;

  v_next_role := upper(trim(COALESCE(p_role, '')));
  IF v_next_role NOT IN ('STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN') THEN
    RAISE EXCEPTION 'Unsupported role: "%".', p_role;
  END IF;

  IF v_actor.role <> 'SUPER_ADMIN' AND (v_next_role = 'SUPER_ADMIN' OR v_target.role = 'SUPER_ADMIN') THEN
    RAISE EXCEPTION 'Only SUPER_ADMIN may grant or alter SUPER_ADMIN roles.';
  END IF;

  IF v_target.id = v_actor.id AND v_next_role <> v_target.role AND v_actor.role <> 'SUPER_ADMIN' THEN
    RAISE EXCEPTION 'College admins cannot alter their own role directly.';
  END IF;

  -- Preserve existing department/team when omitted (NULL) unless explicit clear flag is true
  v_next_dept := CASE
    WHEN COALESCE(p_clear_department, FALSE) THEN NULL
    ELSE COALESCE(p_department_id, v_target.department_id)
  END;
  v_next_team := CASE
    WHEN COALESCE(p_clear_responsible_team, FALSE) THEN NULL
    ELSE COALESCE(p_responsible_team_id, v_target.responsible_team_id)
  END;

  IF v_next_dept IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.departments d
      WHERE d.id = v_next_dept
        AND d.college_id = v_target.college_id
    ) THEN
      RAISE EXCEPTION 'Department does not exist or belongs to another college.';
    END IF;
  END IF;

  IF v_next_team IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.responsible_teams rt
      WHERE rt.id = v_next_team
        AND rt.college_id = v_target.college_id
        AND COALESCE(rt.is_active, TRUE) = TRUE
    ) THEN
      RAISE EXCEPTION 'Responsible team must be active and belong to the target user college.';
    END IF;
  END IF;

  -- Idempotent repeat check
  IF v_target.role = v_next_role
     AND v_target.department_id IS NOT DISTINCT FROM v_next_dept
     AND v_target.responsible_team_id IS NOT DISTINCT FROM v_next_team THEN
    v_target.verification_token := NULL;
    RETURN v_target;
  END IF;

  v_prev_role := v_target.role;
  v_prev_dept := v_target.department_id;
  v_prev_team := v_target.responsible_team_id;

  UPDATE public.users
  SET role = v_next_role,
      department_id = v_next_dept,
      responsible_team_id = v_next_team,
      updated_at = NOW()
  WHERE id = p_target_user_id
  RETURNING * INTO v_target;

  INSERT INTO public.audit_logs (user_id, user_email, action, resource_type, resource_id, details)
  VALUES (
    v_actor.id,
    v_actor.email,
    'USER_ROLE_UPDATED',
    'users',
    p_target_user_id::text,
    jsonb_build_object(
      'previous_role', v_prev_role,
      'new_role', v_next_role,
      'previous_department_id', v_prev_dept,
      'new_department_id', v_next_dept,
      'previous_team_id', v_prev_team,
      'new_team_id', v_next_team
    )
  );

  v_target.verification_token := NULL;
  RETURN v_target;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_campus_problem(uuid, uuid, character varying, text, uuid, uuid, character varying, character varying, numeric, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.assign_campus_problem(uuid, uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.staff_transition_problem(uuid, character varying, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reporter_confirm_problem(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.add_campus_comment(uuid, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.register_problem_attachment(uuid, character varying, character varying, text, character varying, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_update_user_account(uuid, character varying, uuid, uuid, boolean, boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.submit_campus_problem(uuid, uuid, character varying, text, uuid, uuid, character varying, character varying, numeric, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_campus_problem(uuid, uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_transition_problem(uuid, character varying, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reporter_confirm_problem(uuid, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_campus_comment(uuid, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_problem_attachment(uuid, character varying, character varying, text, character varying, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user_account(uuid, character varying, uuid, uuid, boolean, boolean) TO authenticated;
