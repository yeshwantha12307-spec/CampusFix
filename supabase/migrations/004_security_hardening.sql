-- ============================================================================
-- CampusFix AI — Phase 3 Joint Security Hardening (004)
-- Target: Verified existing 20-table CampusFix schema (NON-DESTRUCTIVE).
-- Execute BEFORE 005_workflow_rpcs.sql in Supabase Dashboard -> SQL Editor.
--
-- Design Guarantees:
--   * Never drops/truncates tables or deletes existing user/complaint data.
--   * Do NOT execute legacy 001/002/003 migrations.
--   * ZERO client-controllable GUC bypasses (removed all app.bypass_* settings).
--   * Email verification is checked authoritatively against `auth.users.email_confirmed_at`
--     instead of untrusted/unreliable top-level JWT claims.
--   * `public.users.verification_token` is excluded from authenticated SELECT grants.
--   * Guard triggers are SECURITY INVOKER with `CURRENT_USER IN ('authenticated','anon')`
--     checks so direct client DML is strictly constrained while SECURITY DEFINER
--     workflow RPCs (owned by postgres) run atomically after server validation.
--   * Workflow-only tables (`problems`, `problem_assignments`,
--     `problem_status_history`, `problem_comments`, `attachments`,
--     `reporter_confirmations`, `audit_logs`, `notifications` writes except
--     `is_read`) revoke direct client mutations so workflows cannot be bypassed.
--   * Idempotent: safely drops every verified legacy policy (all 38) plus every
--     new policy before recreation, with per-command RLS policies (zero FOR ALL).
-- ============================================================================

-- ============================================================================
-- 1. Hardened Auth & Multi-College Helper Functions
--    All SECURITY DEFINER helpers pin `SET search_path = pg_catalog, public, pg_temp`,
--    schema-qualify all references, and never read privileged roles from user_metadata.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auth_current_user_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id uuid;
  v_auth_email text;
  v_email_confirmed_at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  -- Authoritative email verification check directly from auth.users
  SELECT lower(trim(COALESCE(au.email, ''))), au.email_confirmed_at
  INTO v_auth_email, v_email_confirmed_at
  FROM auth.users au
  WHERE au.id = auth.uid()
  LIMIT 1;

  -- Unverified users must not resolve to an active CampusFix profile
  IF v_email_confirmed_at IS NULL THEN
    RETURN NULL;
  END IF;

  -- Primary strict match: auth.uid() = public.users.id
  SELECT u.id INTO v_user_id
  FROM public.users u
  WHERE u.id = auth.uid()
  LIMIT 1;

  IF v_user_id IS NOT NULL THEN
    RETURN v_user_id;
  END IF;

  -- Controlled legacy fallback ONLY when auth.users confirms the email AND the
  -- matched `public.users` row is an unlinked pre-seeded row
  IF v_auth_email <> '' THEN
    SELECT u.id INTO v_user_id
    FROM public.users u
    WHERE lower(u.email) = v_auth_email
      AND NOT EXISTS (
        SELECT 1 FROM auth.users au2 WHERE au2.id = u.id
      )
    LIMIT 1;
  END IF;

  RETURN v_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_current_user_role()
RETURNS character varying
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_role character varying;
  v_uid uuid;
BEGIN
  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT u.role INTO v_role
  FROM public.users u
  WHERE u.id = v_uid
  LIMIT 1;

  RETURN COALESCE(v_role, 'STUDENT');
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_current_user_college_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_college_id uuid;
  v_uid uuid;
BEGIN
  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT u.college_id INTO v_college_id
  FROM public.users u
  WHERE u.id = v_uid
  LIMIT 1;

  RETURN v_college_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_current_user_team_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_team_id uuid;
  v_uid uuid;
BEGIN
  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT u.responsible_team_id INTO v_team_id
  FROM public.users u
  WHERE u.id = v_uid
  LIMIT 1;

  RETURN v_team_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_current_user_department_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_dept_id uuid;
  v_uid uuid;
BEGIN
  v_uid := public.auth_current_user_id();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT u.department_id INTO v_dept_id
  FROM public.users u
  WHERE u.id = v_uid
  LIMIT 1;

  RETURN v_dept_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_is_super_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RETURN public.auth_current_user_id() IS NOT NULL
    AND public.auth_current_user_role() = 'SUPER_ADMIN';
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_is_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RETURN public.auth_current_user_id() IS NOT NULL
    AND public.auth_current_user_role() IN ('IT_ADMIN', 'SUPER_ADMIN');
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_is_coordinator()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RETURN public.auth_current_user_id() IS NOT NULL
    AND public.auth_current_user_role() IN ('COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN');
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_is_staff()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RETURN public.auth_current_user_id() IS NOT NULL
    AND public.auth_current_user_role() IN (
      'RESPONSIBLE_STAFF',
      'TECHNICIAN',
      'COORDINATOR',
      'HOD',
      'IT_ADMIN',
      'SUPER_ADMIN'
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_is_mamcet_user()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_auth_email text;
  v_email_confirmed_at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT lower(trim(COALESCE(au.email, ''))), au.email_confirmed_at
  INTO v_auth_email, v_email_confirmed_at
  FROM auth.users au
  WHERE au.id = auth.uid()
  LIMIT 1;

  IF v_email_confirmed_at IS NULL THEN
    RETURN FALSE;
  END IF;

  IF public.auth_current_user_id() IS NOT NULL THEN
    RETURN TRUE;
  END IF;

  RETURN v_auth_email LIKE '%@mamcet.com';
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_can_access_college(target_college_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF public.auth_current_user_id() IS NULL OR target_college_id IS NULL THEN
    RETURN FALSE;
  END IF;

  IF public.auth_is_super_admin() THEN
    RETURN TRUE;
  END IF;

  RETURN public.auth_current_user_college_id() = target_college_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.location_college_id(p_location_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT b.college_id
  FROM public.locations l
  JOIN public.floors f ON f.id = l.floor_id
  JOIN public.buildings b ON b.id = f.building_id
  WHERE l.id = p_location_id
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.problem_college_id(p_problem_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT COALESCE(b.college_id, rt.college_id)
  FROM public.problems p
  LEFT JOIN public.locations l ON l.id = p.location_id
  LEFT JOIN public.floors f ON f.id = l.floor_id
  LEFT JOIN public.buildings b ON b.id = f.building_id
  LEFT JOIN public.responsible_teams rt ON rt.id = p.responsible_team_id
  WHERE p.id = p_problem_id
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.auth_current_user_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_current_user_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_current_user_college_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_current_user_team_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_current_user_department_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_is_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_is_coordinator() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_is_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_is_mamcet_user() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.auth_can_access_college(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.location_college_id(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.problem_college_id(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.auth_current_user_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_current_user_college_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_current_user_team_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_current_user_department_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_is_coordinator() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_is_mamcet_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_can_access_college(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.location_college_id(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.problem_college_id(uuid) TO authenticated;

-- ============================================================================
-- 2. GUC-Free SECURITY INVOKER Trigger Guards
--    * When DML runs directly from `authenticated` / `anon`, CURRENT_USER is
--      'authenticated' or 'anon' -> strict field & transition guards execute.
--    * When DML executes inside a SECURITY DEFINER RPC (005) or auth trigger,
--      CURRENT_USER is the trusted function owner -> RPC validations apply.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.tg_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- 2A. Protect `public.users` from self-escalation, email tampering & college hopping
CREATE OR REPLACE FUNCTION public.tg_guard_users_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_caller_id uuid;
  v_caller_role character varying;
  v_caller_college uuid;
BEGIN
  -- Always preserve id and created_at
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'User identifier and creation timestamp are immutable.';
  END IF;

  -- Direct client requests (`authenticated` / `anon`) cannot bypass via any session GUC
  IF CURRENT_USER IN ('authenticated', 'anon') THEN
    v_caller_id := public.auth_current_user_id();
    v_caller_role := public.auth_current_user_role();
    v_caller_college := public.auth_current_user_college_id();

    IF v_caller_id IS NULL OR v_caller_role IS NULL THEN
      RAISE EXCEPTION 'Authenticated CampusFix profile required.';
    END IF;

    IF char_length(trim(COALESCE(NEW.full_name, ''))) < 2 OR char_length(trim(COALESCE(NEW.full_name, ''))) > 120 THEN
      RAISE EXCEPTION 'Full name must be between 2 and 120 characters.';
    END IF;

    -- Direct client updates may ONLY edit own display name; privileged fields require admin RPC
    IF NEW.id <> v_caller_id THEN
      RAISE EXCEPTION 'Direct profile updates are restricted to your own profile.';
    END IF;

    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.college_id IS DISTINCT FROM OLD.college_id
       OR NEW.department_id IS DISTINCT FROM OLD.department_id
       OR NEW.responsible_team_id IS DISTINCT FROM OLD.responsible_team_id
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.is_email_verified IS DISTINCT FROM OLD.is_email_verified
       OR NEW.verification_token IS DISTINCT FROM OLD.verification_token THEN
      RAISE EXCEPTION 'Privileged account fields (role, college, department, team, email, verification) cannot be modified directly.';
    END IF;
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- 2B. Protect `public.problems` against spoofed direct INSERTs (defense-in-depth)
CREATE OR REPLACE FUNCTION public.tg_guard_problems_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid uuid;
  v_user_role character varying;
  v_user_college uuid;
  v_user_email character varying;
  v_user_name character varying;
  v_loc_college uuid;
  v_loc_active boolean;
  v_sev character varying;
  v_ai_sev character varying;
BEGIN
  IF CURRENT_USER IN ('authenticated', 'anon') THEN
    v_uid := public.auth_current_user_id();
    IF v_uid IS NULL THEN
      RAISE EXCEPTION 'Authenticated CampusFix profile required to submit a problem.';
    END IF;

    SELECT u.role, u.college_id, u.email, u.full_name
    INTO v_user_role, v_user_college, v_user_email, v_user_name
    FROM public.users u
    WHERE u.id = v_uid
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Reporter profile not found.';
    END IF;

    NEW.reporter_id := v_uid;
    NEW.reporter_email := v_user_email;
    NEW.reporter_name := v_user_name;
    NEW.reporter_role := v_user_role;

    SELECT b.college_id, COALESCE(l.is_active, TRUE)
    INTO v_loc_college, v_loc_active
    FROM public.locations l
    JOIN public.floors f ON f.id = l.floor_id
    JOIN public.buildings b ON b.id = f.building_id
    WHERE l.id = NEW.location_id;

    IF v_loc_college IS NULL OR NOT v_loc_active THEN
      RAISE EXCEPTION 'Selected location does not exist or is inactive.';
    END IF;

    IF v_user_role <> 'SUPER_ADMIN' AND v_loc_college <> v_user_college THEN
      RAISE EXCEPTION 'Cannot submit complaints for another college.';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.problem_categories pc
      WHERE pc.id = NEW.category_id AND COALESCE(pc.is_active, TRUE) = TRUE
    ) THEN
      RAISE EXCEPTION 'Invalid or inactive category.';
    END IF;

    IF NEW.problem_type_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.problem_types pt
      WHERE pt.id = NEW.problem_type_id
        AND pt.category_id = NEW.category_id
        AND COALESCE(pt.is_active, TRUE) = TRUE
    ) THEN
      RAISE EXCEPTION 'Invalid or mismatched problem type.';
    END IF;

    IF NEW.asset_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.assets a
      WHERE a.id = NEW.asset_id AND a.location_id = NEW.location_id
    ) THEN
      RAISE EXCEPTION 'Asset does not belong to the selected location.';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.responsible_teams rt
      WHERE rt.id = NEW.responsible_team_id
        AND rt.college_id = v_loc_college
        AND COALESCE(rt.is_active, TRUE) = TRUE
    ) THEN
      RAISE EXCEPTION 'Responsible team must be active and belong to the target college.';
    END IF;

    NEW.title := trim(COALESCE(NEW.title, ''));
    NEW.description := trim(COALESCE(NEW.description, ''));
    IF char_length(NEW.title) < 3 OR char_length(NEW.title) > 200 THEN
      RAISE EXCEPTION 'Complaint title must be between 3 and 200 characters.';
    END IF;
    IF char_length(NEW.description) < 5 OR char_length(NEW.description) > 5000 THEN
      RAISE EXCEPTION 'Complaint description must be between 5 and 5000 characters.';
    END IF;

    v_sev := upper(trim(COALESCE(NEW.severity, 'MEDIUM')));
    IF v_sev NOT IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') THEN
      RAISE EXCEPTION 'Invalid severity "%".', NEW.severity;
    END IF;
    NEW.severity := v_sev;

    v_ai_sev := upper(trim(COALESCE(NEW.ai_suggested_severity, '')));
    NEW.ai_suggested_severity := CASE
      WHEN v_ai_sev IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') THEN v_ai_sev
      ELSE NULL
    END;
    IF NEW.ai_confidence IS NOT NULL THEN
      NEW.ai_confidence := LEAST(100, GREATEST(0, NEW.ai_confidence));
    END IF;
    IF NEW.ai_analysis_notes IS NOT NULL THEN
      NEW.ai_analysis_notes := left(trim(NEW.ai_analysis_notes), 2000);
    END IF;

    NEW.ticket_id := format(
      'CF-%s-%s',
      to_char(NOW(), 'YYYY'),
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
    );
    NEW.assigned_staff_id := NULL;
    NEW.assigned_staff_name := NULL;
    NEW.status := 'SUBMITTED';
    NEW.resolution_status := 'UNRESOLVED';
    NEW.reporter_confirmation := 'NOT_APPLICABLE';
    NEW.resolution_notes := NULL;
    NEW.resolution_proof_url := NULL;
    NEW.resolved_at := NULL;
    NEW.resolved_by_staff_name := NULL;
    NEW.confirmation_feedback := NULL;
    NEW.confirmed_at := NULL;
    NEW.reopened_count := 0;
    NEW.created_at := NOW();
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- 2C. Protect `public.problems` against unauthorized field/status changes on UPDATE
CREATE OR REPLACE FUNCTION public.tg_guard_problems_field_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_caller_id uuid;
  v_caller_role character varying;
  v_caller_college uuid;
  v_caller_team uuid;
  v_old_college uuid;
  v_new_loc_college uuid;
  v_transition_ok boolean;
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.ticket_id IS DISTINCT FROM OLD.ticket_id
     OR NEW.reporter_id IS DISTINCT FROM OLD.reporter_id
     OR NEW.reporter_email IS DISTINCT FROM OLD.reporter_email
     OR NEW.reporter_name IS DISTINCT FROM OLD.reporter_name
     OR NEW.reporter_role IS DISTINCT FROM OLD.reporter_role
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Problem identifier, ticket_id, reporter identity, and created_at are immutable.';
  END IF;

  IF CURRENT_USER IN ('authenticated', 'anon') THEN
    v_caller_id := public.auth_current_user_id();
    v_caller_role := public.auth_current_user_role();
    v_caller_college := public.auth_current_user_college_id();
    v_caller_team := public.auth_current_user_team_id();
    v_old_college := public.location_college_id(OLD.location_id);
    v_new_loc_college := public.location_college_id(NEW.location_id);

    IF v_caller_id IS NULL OR v_caller_role IS NULL THEN
      RAISE EXCEPTION 'Authenticated CampusFix profile required.';
    END IF;

    IF v_caller_role <> 'SUPER_ADMIN' THEN
      IF v_old_college IS DISTINCT FROM v_caller_college
         OR v_new_loc_college IS DISTINCT FROM v_caller_college THEN
        RAISE EXCEPTION 'Cross-college problem modification is prohibited.';
      END IF;
    END IF;

    IF NEW.severity NOT IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') THEN
      RAISE EXCEPTION 'Invalid severity value.';
    END IF;

    -- Coordinators / HODs / IT_ADMINs / SUPER_ADMINs: cannot forge reporter confirmation fields
    IF v_caller_role IN ('COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN') THEN
      IF NEW.confirmation_feedback IS DISTINCT FROM OLD.confirmation_feedback
         OR NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at
         OR NEW.reporter_confirmation IS DISTINCT FROM OLD.reporter_confirmation
         OR NEW.reopened_count IS DISTINCT FROM OLD.reopened_count THEN
        RAISE EXCEPTION 'Staff and administrators cannot alter reporter confirmation fields.';
      END IF;

      IF OLD.status IN ('CLOSED', 'CONFIRMED', 'REJECTED') AND NEW.status IS DISTINCT FROM OLD.status THEN
        RAISE EXCEPTION 'Closed, confirmed, or rejected complaints cannot be transitioned directly.';
      END IF;

      IF NEW.responsible_team_id IS DISTINCT FROM OLD.responsible_team_id AND NOT EXISTS (
        SELECT 1 FROM public.responsible_teams rt
        WHERE rt.id = NEW.responsible_team_id
          AND rt.college_id = v_new_loc_college
          AND COALESCE(rt.is_active, TRUE) = TRUE
      ) THEN
        RAISE EXCEPTION 'Responsible team must be active and belong to the problem college.';
      END IF;

      IF NEW.assigned_staff_id IS DISTINCT FROM OLD.assigned_staff_id AND NEW.assigned_staff_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = NEW.assigned_staff_id
          AND u.college_id = v_new_loc_college
          AND u.role IN ('RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN')
      ) THEN
        RAISE EXCEPTION 'Assigned staff must hold an eligible role in the same college.';
      END IF;

      NEW.updated_at := NOW();
      RETURN NEW;
    END IF;

    -- Staff / Technician: strict transition map + immutable ticket/assignment/confirmation fields
    IF v_caller_role IN ('RESPONSIBLE_STAFF', 'TECHNICIAN')
       AND (
         OLD.assigned_staff_id = v_caller_id
         OR (v_caller_team IS NOT NULL AND OLD.responsible_team_id = v_caller_team)
       ) THEN
      IF OLD.status IN ('CLOSED', 'CONFIRMED', 'REJECTED') THEN
        RAISE EXCEPTION 'Staff cannot modify closed, confirmed, or rejected complaints.';
      END IF;

      IF NEW.location_id IS DISTINCT FROM OLD.location_id
         OR NEW.asset_id IS DISTINCT FROM OLD.asset_id
         OR NEW.category_id IS DISTINCT FROM OLD.category_id
         OR NEW.problem_type_id IS DISTINCT FROM OLD.problem_type_id
         OR NEW.title IS DISTINCT FROM OLD.title
         OR NEW.description IS DISTINCT FROM OLD.description
         OR NEW.photo_url IS DISTINCT FROM OLD.photo_url
         OR NEW.severity IS DISTINCT FROM OLD.severity
         OR NEW.ai_suggested_severity IS DISTINCT FROM OLD.ai_suggested_severity
         OR NEW.ai_confidence IS DISTINCT FROM OLD.ai_confidence
         OR NEW.ai_analysis_notes IS DISTINCT FROM OLD.ai_analysis_notes
         OR NEW.responsible_team_id IS DISTINCT FROM OLD.responsible_team_id
         OR NEW.assigned_staff_id IS DISTINCT FROM OLD.assigned_staff_id
         OR NEW.assigned_staff_name IS DISTINCT FROM OLD.assigned_staff_name
         OR NEW.reopened_count IS DISTINCT FROM OLD.reopened_count
         OR NEW.confirmation_feedback IS DISTINCT FROM OLD.confirmation_feedback
         OR NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at
         OR NEW.reporter_confirmation IS DISTINCT FROM OLD.reporter_confirmation THEN
        RAISE EXCEPTION 'Staff cannot modify protected reporter, assignment, severity, AI, or confirmation fields.';
      END IF;

      v_transition_ok := (
        (OLD.status IN ('REPORTED', 'SUBMITTED', 'ASSIGNED', 'REOPENED') AND NEW.status = 'ACCEPTED')
        OR (OLD.status = 'ACCEPTED' AND NEW.status = 'IN_PROGRESS')
        OR (OLD.status = 'IN_PROGRESS' AND NEW.status = 'RESOLVED_BY_STAFF')
        OR (OLD.status = 'RESOLVED_BY_STAFF' AND NEW.status = 'AWAITING_CONFIRMATION')
      );

      IF NOT v_transition_ok THEN
        RAISE EXCEPTION 'Invalid staff transition from % to %.', OLD.status, NEW.status;
      END IF;

      NEW.updated_at := NOW();
      RETURN NEW;
    END IF;

    -- Reporter (including STUDENT): confirmation/reopen ONLY when awaiting confirmation
    IF OLD.reporter_id = v_caller_id THEN
      IF NEW.location_id IS DISTINCT FROM OLD.location_id
         OR NEW.asset_id IS DISTINCT FROM OLD.asset_id
         OR NEW.category_id IS DISTINCT FROM OLD.category_id
         OR NEW.problem_type_id IS DISTINCT FROM OLD.problem_type_id
         OR NEW.title IS DISTINCT FROM OLD.title
         OR NEW.description IS DISTINCT FROM OLD.description
         OR NEW.photo_url IS DISTINCT FROM OLD.photo_url
         OR NEW.severity IS DISTINCT FROM OLD.severity
         OR NEW.ai_suggested_severity IS DISTINCT FROM OLD.ai_suggested_severity
         OR NEW.ai_confidence IS DISTINCT FROM OLD.ai_confidence
         OR NEW.ai_analysis_notes IS DISTINCT FROM OLD.ai_analysis_notes
         OR NEW.responsible_team_id IS DISTINCT FROM OLD.responsible_team_id
         OR NEW.assigned_staff_id IS DISTINCT FROM OLD.assigned_staff_id
         OR NEW.assigned_staff_name IS DISTINCT FROM OLD.assigned_staff_name
         OR NEW.resolution_notes IS DISTINCT FROM OLD.resolution_notes
         OR NEW.resolution_proof_url IS DISTINCT FROM OLD.resolution_proof_url
         OR NEW.resolved_at IS DISTINCT FROM OLD.resolved_at
         OR NEW.resolved_by_staff_name IS DISTINCT FROM OLD.resolved_by_staff_name THEN
        RAISE EXCEPTION 'Reporters cannot modify assignment, severity, AI analysis, or resolution fields.';
      END IF;

      IF OLD.status NOT IN ('AWAITING_CONFIRMATION', 'RESOLVED_BY_STAFF')
         OR NEW.status NOT IN ('CONFIRMED', 'CLOSED', 'REOPENED') THEN
        RAISE EXCEPTION 'Reporters may only confirm (CONFIRMED) or reopen (REOPENED) complaints awaiting confirmation.';
      END IF;

      NEW.updated_at := NOW();
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Unauthorized problem update attempt.';
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- 2D. Protect `public.notifications`: clients can ONLY update `is_read` on their own rows
CREATE OR REPLACE FUNCTION public.tg_guard_notifications_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF CURRENT_USER IN ('authenticated', 'anon') THEN
    IF OLD.user_id IS DISTINCT FROM public.auth_current_user_id() THEN
      RAISE EXCEPTION 'Users may only mark their own notifications as read.';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.problem_id IS DISTINCT FROM OLD.problem_id
       OR NEW.ticket_id IS DISTINCT FROM OLD.ticket_id
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.message IS DISTINCT FROM OLD.message
       OR NEW.notification_type IS DISTINCT FROM OLD.notification_type
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Only notification read state (is_read) may be modified.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.tg_set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tg_guard_users_privileged_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tg_guard_problems_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tg_guard_problems_field_updates() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tg_guard_notifications_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_users_privileged_fields ON public.users;
CREATE TRIGGER trg_guard_users_privileged_fields
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_guard_users_privileged_fields();

DROP TRIGGER IF EXISTS trg_guard_problems_insert ON public.problems;
CREATE TRIGGER trg_guard_problems_insert
  BEFORE INSERT ON public.problems
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_guard_problems_insert();

DROP TRIGGER IF EXISTS trg_guard_problems_field_updates ON public.problems;
CREATE TRIGGER trg_guard_problems_field_updates
  BEFORE UPDATE ON public.problems
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_guard_problems_field_updates();

DROP TRIGGER IF EXISTS trg_guard_notifications_update ON public.notifications;
CREATE TRIGGER trg_guard_notifications_update
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_guard_notifications_update();

-- ============================================================================
-- 3. Automatic & Fail-Closed Student Signup Provisioning (auth.users -> public.users)
--    * Never silently skips provisioning errors (aborts transaction safely).
--    * Preserves legitimate pre-provisioned roles when email was not yet paired.
--    * Rejects duplicate confirmed email hijacking & ignores metadata roles.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_email text;
  v_full_name text;
  v_college_id uuid;
  v_existing_id uuid;
BEGIN
  v_email := lower(trim(COALESCE(NEW.email, '')));
  IF v_email = '' THEN
    RAISE EXCEPTION 'Institutional email address is required.';
  END IF;

  IF v_email NOT LIKE '%@mamcet.com' THEN
    RAISE EXCEPTION 'Registration is restricted to @mamcet.com institutional email addresses.';
  END IF;

  SELECT c.id INTO v_college_id
  FROM public.colleges c
  ORDER BY (upper(c.short_code) = 'MAMCET') DESC, c.created_at ASC
  LIMIT 1;

  IF v_college_id IS NULL THEN
    RAISE EXCEPTION 'Cannot provision user profile: no college record exists in public.colleges.';
  END IF;

  SELECT u.id INTO v_existing_id
  FROM public.users u
  WHERE lower(u.email) = v_email
  LIMIT 1
  FOR UPDATE;

  IF v_existing_id IS NOT NULL THEN
    -- Block linking if another distinct auth.users record is already bound to that email/ID
    IF EXISTS (
      SELECT 1 FROM auth.users au
      WHERE au.id <> NEW.id
        AND (au.id = v_existing_id OR (lower(COALESCE(au.email, '')) = v_email AND au.email_confirmed_at IS NOT NULL))
    ) THEN
      RAISE EXCEPTION 'An active authentication account already exists for %.', v_email;
    END IF;

    -- Preserve existing pre-provisioned ID, role, college, department & team!
    IF NEW.email_confirmed_at IS NOT NULL THEN
      UPDATE public.users
      SET is_email_verified = TRUE,
          updated_at = NOW()
      WHERE id = v_existing_id
        AND COALESCE(is_email_verified, FALSE) = FALSE;
    END IF;

    RETURN NEW;
  END IF;

  v_full_name := left(
    regexp_replace(
      COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(v_email, '@', 1)),
      '[[:cntrl:]]',
      '',
      'g'
    ),
    120
  );
  IF char_length(trim(v_full_name)) < 2 THEN
    v_full_name := left(split_part(v_email, '@', 1), 120);
  END IF;

  -- Strictly hardcode role = 'STUDENT' (never read role or college_id from user_metadata)
  INSERT INTO public.users (
    id,
    college_id,
    email,
    full_name,
    role,
    is_email_verified
  ) VALUES (
    NEW.id,
    v_college_id,
    v_email,
    v_full_name,
    'STUDENT',
    NEW.email_confirmed_at IS NOT NULL
  );

  IF NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = NEW.id) THEN
    RAISE EXCEPTION 'Failed to provision user profile for %.', v_email;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_auth_user_email_confirmed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_email text;
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL THEN
    v_email := lower(trim(COALESCE(NEW.email, '')));
    UPDATE public.users
    SET is_email_verified = TRUE,
        updated_at = NOW()
    WHERE id = NEW.id
       OR (
         v_email <> ''
         AND lower(email) = v_email
         AND NOT EXISTS (SELECT 1 FROM auth.users au WHERE au.id = public.users.id AND au.id <> NEW.id)
       );
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_auth_user_email_confirmed() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_on_auth_user_created ON auth.users;
CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

DROP TRIGGER IF EXISTS trg_on_auth_user_confirmed ON auth.users;
CREATE TRIGGER trg_on_auth_user_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_auth_user_email_confirmed();

-- ============================================================================
-- 4. Table Privilege Hardening & Multi-College Granular RLS Policies
--    Every verified legacy policy (38 total) and every new policy is dropped
--    before creation. Direct writes on RPC-governed workflow tables are revoked
--    from `anon` and `authenticated`.
-- ============================================================================

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

-- Grant only required direct client operations (RPC-governed tables are SELECT-only)
REVOKE INSERT, UPDATE, DELETE ON public.problems FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.problem_assignments FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.problem_status_history FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.problem_comments FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.attachments FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.reporter_confirmations FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM authenticated;
REVOKE INSERT, DELETE ON public.notifications FROM authenticated;
REVOKE UPDATE ON public.notifications FROM authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;
REVOKE INSERT, DELETE ON public.users FROM authenticated;
REVOKE SELECT ON public.users FROM authenticated;
GRANT SELECT (id, college_id, department_id, email, full_name, role, is_email_verified, responsible_team_id, created_at, updated_at) ON public.users TO authenticated;
REVOKE UPDATE ON public.users FROM authenticated;
GRANT UPDATE (full_name) ON public.users TO authenticated;

-- 4A. colleges
DROP POLICY IF EXISTS "Allow authenticated read for colleges" ON public.colleges;
DROP POLICY IF EXISTS "Allow admin write for colleges" ON public.colleges;
DROP POLICY IF EXISTS "Allow college scoped read for colleges" ON public.colleges;
DROP POLICY IF EXISTS "Allow super admin write for colleges" ON public.colleges;
DROP POLICY IF EXISTS "Allow super admin insert for colleges" ON public.colleges;
DROP POLICY IF EXISTS "Allow super admin update for colleges" ON public.colleges;
DROP POLICY IF EXISTS "Allow super admin delete for colleges" ON public.colleges;

CREATE POLICY "Allow college scoped read for colleges"
  ON public.colleges FOR SELECT TO authenticated
  USING (public.auth_is_super_admin() OR id = public.auth_current_user_college_id());

CREATE POLICY "Allow super admin insert for colleges"
  ON public.colleges FOR INSERT TO authenticated
  WITH CHECK (public.auth_is_super_admin());

CREATE POLICY "Allow super admin update for colleges"
  ON public.colleges FOR UPDATE TO authenticated
  USING (public.auth_is_super_admin())
  WITH CHECK (public.auth_is_super_admin());

CREATE POLICY "Allow super admin delete for colleges"
  ON public.colleges FOR DELETE TO authenticated
  USING (public.auth_is_super_admin());

-- 4B. problem_categories
DROP POLICY IF EXISTS "Allow authenticated read for problem_categories" ON public.problem_categories;
DROP POLICY IF EXISTS "Allow admin write for problem_categories" ON public.problem_categories;
DROP POLICY IF EXISTS "Allow verified read for problem_categories" ON public.problem_categories;
DROP POLICY IF EXISTS "Allow super admin insert for problem_categories" ON public.problem_categories;
DROP POLICY IF EXISTS "Allow super admin update for problem_categories" ON public.problem_categories;
DROP POLICY IF EXISTS "Allow super admin delete for problem_categories" ON public.problem_categories;

CREATE POLICY "Allow verified read for problem_categories"
  ON public.problem_categories FOR SELECT TO authenticated
  USING (public.auth_current_user_id() IS NOT NULL);

CREATE POLICY "Allow super admin insert for problem_categories"
  ON public.problem_categories FOR INSERT TO authenticated
  WITH CHECK (public.auth_is_super_admin());

CREATE POLICY "Allow super admin update for problem_categories"
  ON public.problem_categories FOR UPDATE TO authenticated
  USING (public.auth_is_super_admin())
  WITH CHECK (public.auth_is_super_admin());

CREATE POLICY "Allow super admin delete for problem_categories"
  ON public.problem_categories FOR DELETE TO authenticated
  USING (public.auth_is_super_admin());

-- 4C. problem_types
DROP POLICY IF EXISTS "Allow authenticated read for problem_types" ON public.problem_types;
DROP POLICY IF EXISTS "Allow admin write for problem_types" ON public.problem_types;
DROP POLICY IF EXISTS "Allow verified read for problem_types" ON public.problem_types;
DROP POLICY IF EXISTS "Allow super admin insert for problem_types" ON public.problem_types;
DROP POLICY IF EXISTS "Allow super admin update for problem_types" ON public.problem_types;
DROP POLICY IF EXISTS "Allow super admin delete for problem_types" ON public.problem_types;

CREATE POLICY "Allow verified read for problem_types"
  ON public.problem_types FOR SELECT TO authenticated
  USING (public.auth_current_user_id() IS NOT NULL);

CREATE POLICY "Allow super admin insert for problem_types"
  ON public.problem_types FOR INSERT TO authenticated
  WITH CHECK (public.auth_is_super_admin());

CREATE POLICY "Allow super admin update for problem_types"
  ON public.problem_types FOR UPDATE TO authenticated
  USING (public.auth_is_super_admin())
  WITH CHECK (public.auth_is_super_admin());

CREATE POLICY "Allow super admin delete for problem_types"
  ON public.problem_types FOR DELETE TO authenticated
  USING (public.auth_is_super_admin());

-- 4D. location_category_mappings
DROP POLICY IF EXISTS "Allow authenticated read for location_category_mappings" ON public.location_category_mappings;
DROP POLICY IF EXISTS "Allow admin write for location_category_mappings" ON public.location_category_mappings;
DROP POLICY IF EXISTS "Allow verified read for location_category_mappings" ON public.location_category_mappings;
DROP POLICY IF EXISTS "Allow super admin insert for location_category_mappings" ON public.location_category_mappings;
DROP POLICY IF EXISTS "Allow super admin update for location_category_mappings" ON public.location_category_mappings;
DROP POLICY IF EXISTS "Allow super admin delete for location_category_mappings" ON public.location_category_mappings;

CREATE POLICY "Allow verified read for location_category_mappings"
  ON public.location_category_mappings FOR SELECT TO authenticated
  USING (public.auth_current_user_id() IS NOT NULL);

CREATE POLICY "Allow super admin insert for location_category_mappings"
  ON public.location_category_mappings FOR INSERT TO authenticated
  WITH CHECK (public.auth_is_super_admin());

CREATE POLICY "Allow super admin update for location_category_mappings"
  ON public.location_category_mappings FOR UPDATE TO authenticated
  USING (public.auth_is_super_admin())
  WITH CHECK (public.auth_is_super_admin());

CREATE POLICY "Allow super admin delete for location_category_mappings"
  ON public.location_category_mappings FOR DELETE TO authenticated
  USING (public.auth_is_super_admin());

-- 4E. departments
DROP POLICY IF EXISTS "Allow authenticated read for departments" ON public.departments;
DROP POLICY IF EXISTS "Allow admin write for departments" ON public.departments;
DROP POLICY IF EXISTS "Allow college read for departments" ON public.departments;
DROP POLICY IF EXISTS "Allow college admin write for departments" ON public.departments;
DROP POLICY IF EXISTS "Allow college admin insert for departments" ON public.departments;
DROP POLICY IF EXISTS "Allow college admin update for departments" ON public.departments;
DROP POLICY IF EXISTS "Allow college admin delete for departments" ON public.departments;

CREATE POLICY "Allow college read for departments"
  ON public.departments FOR SELECT TO authenticated
  USING (public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin insert for departments"
  ON public.departments FOR INSERT TO authenticated
  WITH CHECK (public.auth_is_admin() AND public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin update for departments"
  ON public.departments FOR UPDATE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(college_id))
  WITH CHECK (public.auth_is_admin() AND public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin delete for departments"
  ON public.departments FOR DELETE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(college_id));

-- 4F. buildings
DROP POLICY IF EXISTS "Allow authenticated read for buildings" ON public.buildings;
DROP POLICY IF EXISTS "Allow admin write for buildings" ON public.buildings;
DROP POLICY IF EXISTS "Allow college read for buildings" ON public.buildings;
DROP POLICY IF EXISTS "Allow college admin write for buildings" ON public.buildings;
DROP POLICY IF EXISTS "Allow college admin insert for buildings" ON public.buildings;
DROP POLICY IF EXISTS "Allow college admin update for buildings" ON public.buildings;
DROP POLICY IF EXISTS "Allow college admin delete for buildings" ON public.buildings;

CREATE POLICY "Allow college read for buildings"
  ON public.buildings FOR SELECT TO authenticated
  USING (public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin insert for buildings"
  ON public.buildings FOR INSERT TO authenticated
  WITH CHECK (public.auth_is_admin() AND public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin update for buildings"
  ON public.buildings FOR UPDATE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(college_id))
  WITH CHECK (public.auth_is_admin() AND public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin delete for buildings"
  ON public.buildings FOR DELETE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(college_id));

-- 4G. floors
DROP POLICY IF EXISTS "Allow authenticated read for floors" ON public.floors;
DROP POLICY IF EXISTS "Allow admin write for floors" ON public.floors;
DROP POLICY IF EXISTS "Allow college read for floors" ON public.floors;
DROP POLICY IF EXISTS "Allow college admin write for floors" ON public.floors;
DROP POLICY IF EXISTS "Allow college admin insert for floors" ON public.floors;
DROP POLICY IF EXISTS "Allow college admin update for floors" ON public.floors;
DROP POLICY IF EXISTS "Allow college admin delete for floors" ON public.floors;

CREATE POLICY "Allow college read for floors"
  ON public.floors FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.buildings b
      WHERE b.id = floors.building_id
        AND public.auth_can_access_college(b.college_id)
    )
  );

CREATE POLICY "Allow college admin insert for floors"
  ON public.floors FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_is_admin()
    AND EXISTS (
      SELECT 1 FROM public.buildings b
      WHERE b.id = floors.building_id
        AND public.auth_can_access_college(b.college_id)
    )
  );

CREATE POLICY "Allow college admin update for floors"
  ON public.floors FOR UPDATE TO authenticated
  USING (
    public.auth_is_admin()
    AND EXISTS (
      SELECT 1 FROM public.buildings b
      WHERE b.id = floors.building_id
        AND public.auth_can_access_college(b.college_id)
    )
  )
  WITH CHECK (
    public.auth_is_admin()
    AND EXISTS (
      SELECT 1 FROM public.buildings b
      WHERE b.id = floors.building_id
        AND public.auth_can_access_college(b.college_id)
    )
  );

CREATE POLICY "Allow college admin delete for floors"
  ON public.floors FOR DELETE TO authenticated
  USING (
    public.auth_is_admin()
    AND EXISTS (
      SELECT 1 FROM public.buildings b
      WHERE b.id = floors.building_id
        AND public.auth_can_access_college(b.college_id)
    )
  );

-- 4H. locations
DROP POLICY IF EXISTS "Allow authenticated read for locations" ON public.locations;
DROP POLICY IF EXISTS "Allow admin write for locations" ON public.locations;
DROP POLICY IF EXISTS "Allow college read for locations" ON public.locations;
DROP POLICY IF EXISTS "Allow college admin write for locations" ON public.locations;
DROP POLICY IF EXISTS "Allow college admin insert for locations" ON public.locations;
DROP POLICY IF EXISTS "Allow college admin update for locations" ON public.locations;
DROP POLICY IF EXISTS "Allow college admin delete for locations" ON public.locations;

CREATE POLICY "Allow college read for locations"
  ON public.locations FOR SELECT TO authenticated
  USING (public.auth_can_access_college(public.location_college_id(id)));

CREATE POLICY "Allow college admin insert for locations"
  ON public.locations FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_is_admin()
    AND EXISTS (
      SELECT 1
      FROM public.floors f
      JOIN public.buildings b ON b.id = f.building_id
      WHERE f.id = locations.floor_id
        AND public.auth_can_access_college(b.college_id)
        AND (
          locations.department_id IS NULL
          OR EXISTS (
            SELECT 1 FROM public.departments d
            WHERE d.id = locations.department_id
              AND d.college_id = b.college_id
          )
        )
    )
  );

CREATE POLICY "Allow college admin update for locations"
  ON public.locations FOR UPDATE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(public.location_college_id(id)))
  WITH CHECK (
    public.auth_is_admin()
    AND EXISTS (
      SELECT 1
      FROM public.floors f
      JOIN public.buildings b ON b.id = f.building_id
      WHERE f.id = locations.floor_id
        AND public.auth_can_access_college(b.college_id)
        AND (
          locations.department_id IS NULL
          OR EXISTS (
            SELECT 1 FROM public.departments d
            WHERE d.id = locations.department_id
              AND d.college_id = b.college_id
          )
        )
    )
  );

CREATE POLICY "Allow college admin delete for locations"
  ON public.locations FOR DELETE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(public.location_college_id(id)));

-- 4I. assets
DROP POLICY IF EXISTS "Allow authenticated read for assets" ON public.assets;
DROP POLICY IF EXISTS "Allow admin write for assets" ON public.assets;
DROP POLICY IF EXISTS "Allow college read for assets" ON public.assets;
DROP POLICY IF EXISTS "Allow college admin write for assets" ON public.assets;
DROP POLICY IF EXISTS "Allow college admin insert for assets" ON public.assets;
DROP POLICY IF EXISTS "Allow college admin update for assets" ON public.assets;
DROP POLICY IF EXISTS "Allow college admin delete for assets" ON public.assets;

CREATE POLICY "Allow college read for assets"
  ON public.assets FOR SELECT TO authenticated
  USING (public.auth_can_access_college(public.location_college_id(location_id)));

CREATE POLICY "Allow college admin insert for assets"
  ON public.assets FOR INSERT TO authenticated
  WITH CHECK (public.auth_is_admin() AND public.auth_can_access_college(public.location_college_id(location_id)));

CREATE POLICY "Allow college admin update for assets"
  ON public.assets FOR UPDATE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(public.location_college_id(location_id)))
  WITH CHECK (public.auth_is_admin() AND public.auth_can_access_college(public.location_college_id(location_id)));

CREATE POLICY "Allow college admin delete for assets"
  ON public.assets FOR DELETE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(public.location_college_id(location_id)));

-- 4J. responsible_teams
DROP POLICY IF EXISTS "Allow authenticated read for responsible_teams" ON public.responsible_teams;
DROP POLICY IF EXISTS "Allow admin write for responsible_teams" ON public.responsible_teams;
DROP POLICY IF EXISTS "Allow college read for responsible_teams" ON public.responsible_teams;
DROP POLICY IF EXISTS "Allow college admin write for responsible_teams" ON public.responsible_teams;
DROP POLICY IF EXISTS "Allow college admin insert for responsible_teams" ON public.responsible_teams;
DROP POLICY IF EXISTS "Allow college admin update for responsible_teams" ON public.responsible_teams;
DROP POLICY IF EXISTS "Allow college admin delete for responsible_teams" ON public.responsible_teams;

CREATE POLICY "Allow college read for responsible_teams"
  ON public.responsible_teams FOR SELECT TO authenticated
  USING (public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin insert for responsible_teams"
  ON public.responsible_teams FOR INSERT TO authenticated
  WITH CHECK (public.auth_is_admin() AND public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin update for responsible_teams"
  ON public.responsible_teams FOR UPDATE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(college_id))
  WITH CHECK (public.auth_is_admin() AND public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin delete for responsible_teams"
  ON public.responsible_teams FOR DELETE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(college_id));

-- 4K. routing_rules
DROP POLICY IF EXISTS "Allow authenticated read for routing_rules" ON public.routing_rules;
DROP POLICY IF EXISTS "Allow admin write for routing_rules" ON public.routing_rules;
DROP POLICY IF EXISTS "Allow college read for routing_rules" ON public.routing_rules;
DROP POLICY IF EXISTS "Allow college admin write for routing_rules" ON public.routing_rules;
DROP POLICY IF EXISTS "Allow college admin insert for routing_rules" ON public.routing_rules;
DROP POLICY IF EXISTS "Allow college admin update for routing_rules" ON public.routing_rules;
DROP POLICY IF EXISTS "Allow college admin delete for routing_rules" ON public.routing_rules;

CREATE POLICY "Allow college read for routing_rules"
  ON public.routing_rules FOR SELECT TO authenticated
  USING (public.auth_can_access_college(college_id));

CREATE POLICY "Allow college admin insert for routing_rules"
  ON public.routing_rules FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_is_admin()
    AND public.auth_can_access_college(college_id)
    AND EXISTS (
      SELECT 1 FROM public.responsible_teams rt
      WHERE rt.id = routing_rules.responsible_team_id
        AND rt.college_id = routing_rules.college_id
        AND COALESCE(rt.is_active, TRUE) = TRUE
    )
  );

CREATE POLICY "Allow college admin update for routing_rules"
  ON public.routing_rules FOR UPDATE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(college_id))
  WITH CHECK (
    public.auth_is_admin()
    AND public.auth_can_access_college(college_id)
    AND EXISTS (
      SELECT 1 FROM public.responsible_teams rt
      WHERE rt.id = routing_rules.responsible_team_id
        AND rt.college_id = routing_rules.college_id
        AND COALESCE(rt.is_active, TRUE) = TRUE
    )
  );

CREATE POLICY "Allow college admin delete for routing_rules"
  ON public.routing_rules FOR DELETE TO authenticated
  USING (public.auth_is_admin() AND public.auth_can_access_college(college_id));

-- 4L. users (own `full_name` update only; admin changes use admin_update_user_account RPC)
DROP POLICY IF EXISTS "User can read own profile or admin reads all" ON public.users;
DROP POLICY IF EXISTS "User can update own name" ON public.users;
DROP POLICY IF EXISTS "Users read college-scoped directory" ON public.users;
DROP POLICY IF EXISTS "Users update own profile or college admin manages users" ON public.users;
DROP POLICY IF EXISTS "Users update own display name only" ON public.users;

CREATE POLICY "Users read college-scoped directory"
  ON public.users FOR SELECT TO authenticated
  USING (
    id = public.auth_current_user_id()
    OR public.auth_is_super_admin()
    OR (
      public.auth_can_access_college(college_id)
      AND (
        public.auth_is_admin()
        OR public.auth_is_coordinator()
        OR (
          public.auth_is_staff()
          AND role IN ('RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN')
        )
      )
    )
  );

CREATE POLICY "Users update own display name only"
  ON public.users FOR UPDATE TO authenticated
  USING (id = public.auth_current_user_id())
  WITH CHECK (
    id = public.auth_current_user_id()
    AND role = public.auth_current_user_role()
    AND college_id = public.auth_current_user_college_id()
    AND department_id IS NOT DISTINCT FROM public.auth_current_user_department_id()
    AND responsible_team_id IS NOT DISTINCT FROM public.auth_current_user_team_id()
  );

-- 4M. problems (SELECT + defense-in-depth INSERT/UPDATE policies; writes occur via RPCs)
DROP POLICY IF EXISTS "Problems read access policy" ON public.problems;
DROP POLICY IF EXISTS "Problems create policy" ON public.problems;
DROP POLICY IF EXISTS "Problems update policy" ON public.problems;
DROP POLICY IF EXISTS "Problems read college-scoped policy" ON public.problems;
DROP POLICY IF EXISTS "Problems create college-scoped policy" ON public.problems;
DROP POLICY IF EXISTS "Problems update college-scoped policy" ON public.problems;

CREATE POLICY "Problems read college-scoped policy"
  ON public.problems FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_can_access_college(public.problem_college_id(id))
      AND (
        public.auth_is_admin()
        OR public.auth_is_coordinator()
        OR reporter_id = public.auth_current_user_id()
        OR assigned_staff_id = public.auth_current_user_id()
        OR (
          public.auth_is_staff()
          AND public.auth_current_user_team_id() IS NOT NULL
          AND responsible_team_id = public.auth_current_user_team_id()
        )
      )
    )
  );

CREATE POLICY "Problems create college-scoped policy"
  ON public.problems FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_current_user_id() IS NOT NULL
    AND reporter_id = public.auth_current_user_id()
    AND public.auth_can_access_college(public.location_college_id(location_id))
    AND status IN ('SUBMITTED', 'REPORTED')
    AND resolution_status = 'UNRESOLVED'
    AND reporter_confirmation = 'NOT_APPLICABLE'
    AND assigned_staff_id IS NULL
    AND assigned_staff_name IS NULL
    AND resolved_at IS NULL
    AND confirmed_at IS NULL
    AND COALESCE(reopened_count, 0) = 0
    AND severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
  );

CREATE POLICY "Problems update college-scoped policy"
  ON public.problems FOR UPDATE TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_can_access_college(public.problem_college_id(id))
      AND (
        public.auth_is_admin()
        OR public.auth_is_coordinator()
        OR assigned_staff_id = public.auth_current_user_id()
        OR (
          public.auth_is_staff()
          AND public.auth_current_user_team_id() IS NOT NULL
          AND responsible_team_id = public.auth_current_user_team_id()
        )
        OR reporter_id = public.auth_current_user_id()
      )
    )
  )
  WITH CHECK (
    public.auth_is_super_admin()
    OR (
      public.auth_can_access_college(public.location_college_id(location_id))
      AND (
        public.auth_is_admin()
        OR public.auth_is_coordinator()
        OR (
          public.auth_is_staff()
          AND (
            assigned_staff_id = public.auth_current_user_id()
            OR (public.auth_current_user_team_id() IS NOT NULL AND responsible_team_id = public.auth_current_user_team_id())
          )
          AND status IN ('ACCEPTED', 'IN_PROGRESS', 'RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION')
        )
        OR (
          reporter_id = public.auth_current_user_id()
          AND status IN ('CONFIRMED', 'CLOSED', 'REOPENED')
        )
      )
    )
  );

-- 4N. problem_assignments (SELECT only for clients; INSERT via assign/submit RPCs)
DROP POLICY IF EXISTS "Problem assignments read college-scoped policy" ON public.problem_assignments;
DROP POLICY IF EXISTS "Problem assignments insert coordinator or admin only" ON public.problem_assignments;

CREATE POLICY "Problem assignments read college-scoped policy"
  ON public.problem_assignments FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_can_access_college(public.problem_college_id(problem_id))
      AND (
        public.auth_is_admin()
        OR public.auth_is_coordinator()
        OR assigned_to_user_id = public.auth_current_user_id()
        OR (
          public.auth_current_user_team_id() IS NOT NULL
          AND team_id = public.auth_current_user_team_id()
        )
        OR EXISTS (
          SELECT 1 FROM public.problems p
          WHERE p.id = problem_assignments.problem_id
            AND p.reporter_id = public.auth_current_user_id()
        )
      )
    )
  );

-- 4O. problem_status_history (SELECT only for authorized participants; RPC-only inserts)
DROP POLICY IF EXISTS "Status history read policy" ON public.problem_status_history;
DROP POLICY IF EXISTS "Status history insert policy" ON public.problem_status_history;
DROP POLICY IF EXISTS "Status history read college-scoped policy" ON public.problem_status_history;
DROP POLICY IF EXISTS "Status history insert authorized actor only" ON public.problem_status_history;

CREATE POLICY "Status history read college-scoped policy"
  ON public.problem_status_history FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_can_access_college(public.problem_college_id(problem_id))
      AND EXISTS (
        SELECT 1 FROM public.problems p
        WHERE p.id = problem_status_history.problem_id
          AND (
            public.auth_is_admin()
            OR public.auth_is_coordinator()
            OR p.reporter_id = public.auth_current_user_id()
            OR p.assigned_staff_id = public.auth_current_user_id()
            OR (
              public.auth_is_staff()
              AND public.auth_current_user_team_id() IS NOT NULL
              AND p.responsible_team_id = public.auth_current_user_team_id()
            )
          )
      )
    )
  );

-- 4P. problem_comments (SELECT hiding internal comments from reporters; RPC-only inserts)
DROP POLICY IF EXISTS "Comments read access policy" ON public.problem_comments;
DROP POLICY IF EXISTS "Comments insert policy" ON public.problem_comments;
DROP POLICY IF EXISTS "Comments read college-scoped policy" ON public.problem_comments;
DROP POLICY IF EXISTS "Comments insert college-scoped policy" ON public.problem_comments;

CREATE POLICY "Comments read college-scoped policy"
  ON public.problem_comments FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_can_access_college(public.problem_college_id(problem_id))
      AND EXISTS (
        SELECT 1 FROM public.problems p
        WHERE p.id = problem_comments.problem_id
          AND (
            public.auth_is_admin()
            OR public.auth_is_coordinator()
            OR (COALESCE(is_internal_only, FALSE) = FALSE AND p.reporter_id = public.auth_current_user_id())
            OR (
              public.auth_is_staff()
              AND (
                p.assigned_staff_id = public.auth_current_user_id()
                OR (public.auth_current_user_team_id() IS NOT NULL AND p.responsible_team_id = public.auth_current_user_team_id())
              )
            )
          )
      )
    )
  );

-- 4Q. attachments (SELECT only for problem participants; RPC-only inserts via register_problem_attachment)
DROP POLICY IF EXISTS "Attachments read policy" ON public.attachments;
DROP POLICY IF EXISTS "Attachments insert policy" ON public.attachments;
DROP POLICY IF EXISTS "Attachments read college-scoped policy" ON public.attachments;
DROP POLICY IF EXISTS "Attachments insert authorized policy" ON public.attachments;

CREATE POLICY "Attachments read college-scoped policy"
  ON public.attachments FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_can_access_college(public.problem_college_id(problem_id))
      AND (
        uploaded_by_user_id = public.auth_current_user_id()
        OR public.auth_is_admin()
        OR public.auth_is_coordinator()
        OR EXISTS (
          SELECT 1 FROM public.problems p
          WHERE p.id = attachments.problem_id
            AND (
              p.reporter_id = public.auth_current_user_id()
              OR p.assigned_staff_id = public.auth_current_user_id()
              OR (
                public.auth_is_staff()
                AND public.auth_current_user_team_id() IS NOT NULL
                AND p.responsible_team_id = public.auth_current_user_team_id()
              )
            )
        )
      )
    )
  );

-- 4R. reporter_confirmations (SELECT only for participants; RPC-only inserts via reporter_confirm_problem)
DROP POLICY IF EXISTS "Reporter confirmations read policy" ON public.reporter_confirmations;
DROP POLICY IF EXISTS "Reporter confirmations insert policy" ON public.reporter_confirmations;
DROP POLICY IF EXISTS "Reporter confirmations read college-scoped policy" ON public.reporter_confirmations;
DROP POLICY IF EXISTS "Reporter confirmations insert reporter-only policy" ON public.reporter_confirmations;

CREATE POLICY "Reporter confirmations read college-scoped policy"
  ON public.reporter_confirmations FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_can_access_college(public.problem_college_id(problem_id))
      AND (
        reporter_id = public.auth_current_user_id()
        OR public.auth_is_admin()
        OR public.auth_is_coordinator()
        OR EXISTS (
          SELECT 1 FROM public.problems p
          WHERE p.id = reporter_confirmations.problem_id
            AND p.assigned_staff_id = public.auth_current_user_id()
        )
      )
    )
  );

-- 4S. audit_logs (SELECT only for SUPER_ADMIN or college IT_ADMIN; RPC-only inserts)
DROP POLICY IF EXISTS "Audit logs read policy" ON public.audit_logs;
DROP POLICY IF EXISTS "Audit logs insert policy" ON public.audit_logs;
DROP POLICY IF EXISTS "Audit logs read college-scoped admin policy" ON public.audit_logs;
DROP POLICY IF EXISTS "Audit logs insert own-identity only" ON public.audit_logs;

CREATE POLICY "Audit logs read college-scoped admin policy"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_is_admin()
      AND EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = audit_logs.user_id
          AND public.auth_can_access_college(u.college_id)
      )
    )
  );

-- 4T. notifications (SELECT own + UPDATE `is_read` only; RPC-only inserts, no deletes)
DROP POLICY IF EXISTS "Notifications read and manage policy" ON public.notifications;
DROP POLICY IF EXISTS "Notifications read own policy" ON public.notifications;
DROP POLICY IF EXISTS "Notifications mark own read policy" ON public.notifications;

CREATE POLICY "Notifications read own policy"
  ON public.notifications FOR SELECT TO authenticated
  USING (user_id = public.auth_current_user_id());

CREATE POLICY "Notifications mark own read policy"
  ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = public.auth_current_user_id())
  WITH CHECK (user_id = public.auth_current_user_id());

-- ============================================================================
-- 5. Storage Policies for Private Bucket `ticket-attachments`
--    Object path format: {college_id}/{problem_id}/{evidence_type}/{filename}
--    Verified schema: storage.objects.owner (uuid), storage.objects.owner_id (text).
--    * Evidence types ('before', 'after') restricted strictly to assigned/team staff,
--      coordinators, HODs, or admins (not mere reporters).
--    * Evidence types ('reopen') restricted strictly to problem reporter or admins.
--    * Evidence types ('initial', 'comment') permitted for authorized participants.
--    * Upload ownership checks `owner_id` (text) and legacy `owner` (uuid) safely.
--    * UPDATE disallowed (immutable evidence).
--    * DELETE restricted strictly to uploader rollback of unregistered objects <= 15 mins.
-- ============================================================================

-- Safely remove any legacy permissive `storage.objects` policy scoped to `ticket-attachments`
-- while preserving unrelated policies (e.g., other buckets) and avoiding blanket deletion.
DO $$
DECLARE
  v_pol record;
BEGIN
  FOR v_pol IN
    SELECT p.policyname
    FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'storage'
      AND p.tablename = 'objects'
      AND p.permissive = 'PERMISSIVE'
      AND (
        COALESCE(p.qual, '') ILIKE '%ticket-attachments%'
        OR COALESCE(p.with_check, '') ILIKE '%ticket-attachments%'
      )
      AND p.policyname NOT IN (
        'Ticket attachments private read policy',
        'Ticket attachments private upload policy',
        'Ticket attachments private delete policy'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', v_pol.policyname);
  END LOOP;
END;
$$;

DROP POLICY IF EXISTS "Ticket attachments private read policy" ON storage.objects;
DROP POLICY IF EXISTS "Ticket attachments private upload policy" ON storage.objects;
DROP POLICY IF EXISTS "Ticket attachments private delete policy" ON storage.objects;

CREATE POLICY "Ticket attachments private read policy"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'ticket-attachments'
    AND auth.uid() IS NOT NULL
    AND public.auth_current_user_id() IS NOT NULL
    AND name NOT LIKE '%..%'
    AND name NOT LIKE '/%'
    AND name NOT LIKE '%/'
    AND name NOT LIKE '%//%'
    AND array_length(storage.foldername(name), 1) = 3
    AND (
      public.auth_is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.auth_current_user_college_id()::text
        AND EXISTS (
          SELECT 1 FROM public.problems p
          WHERE p.id::text = (storage.foldername(name))[2]
            AND public.problem_college_id(p.id)::text = (storage.foldername(name))[1]
            AND (
              public.auth_is_admin()
              OR public.auth_is_coordinator()
              OR p.reporter_id = public.auth_current_user_id()
              OR p.assigned_staff_id = public.auth_current_user_id()
              OR (
                public.auth_is_staff()
                AND public.auth_current_user_team_id() IS NOT NULL
                AND p.responsible_team_id = public.auth_current_user_team_id()
              )
            )
        )
      )
    )
  );

CREATE POLICY "Ticket attachments private upload policy"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'ticket-attachments'
    AND auth.uid() IS NOT NULL
    AND public.auth_current_user_id() IS NOT NULL
    AND (
      owner_id = auth.uid()::text
      OR (owner_id IS NULL AND owner = auth.uid())
    )
    AND name NOT LIKE '%..%'
    AND name NOT LIKE '/%'
    AND name NOT LIKE '%/'
    AND name NOT LIKE '%//%'
    AND array_length(storage.foldername(name), 1) = 3
    AND (storage.foldername(name))[3] IN ('initial', 'before', 'after', 'reopen', 'comment')
    AND (
      public.auth_is_super_admin()
      OR (storage.foldername(name))[1] = public.auth_current_user_college_id()::text
    )
    AND EXISTS (
      SELECT 1 FROM public.problems p
      WHERE p.id::text = (storage.foldername(name))[2]
        AND public.problem_college_id(p.id)::text = (storage.foldername(name))[1]
        AND public.auth_can_access_college(public.problem_college_id(p.id))
        AND CASE
          WHEN (storage.foldername(name))[3] IN ('before', 'after') THEN (
            public.auth_is_super_admin()
            OR public.auth_is_admin()
            OR public.auth_is_coordinator()
            OR p.assigned_staff_id = public.auth_current_user_id()
            OR (
              public.auth_is_staff()
              AND public.auth_current_user_team_id() IS NOT NULL
              AND p.responsible_team_id = public.auth_current_user_team_id()
            )
          )
          WHEN (storage.foldername(name))[3] = 'reopen' THEN (
            public.auth_is_super_admin()
            OR public.auth_is_admin()
            OR p.reporter_id = public.auth_current_user_id()
          )
          ELSE (
            public.auth_is_super_admin()
            OR public.auth_is_admin()
            OR public.auth_is_coordinator()
            OR p.reporter_id = public.auth_current_user_id()
            OR p.assigned_staff_id = public.auth_current_user_id()
            OR (
              public.auth_is_staff()
              AND public.auth_current_user_team_id() IS NOT NULL
              AND p.responsible_team_id = public.auth_current_user_team_id()
            )
          )
        END
    )
  );

-- Restricted solely to rollback cleanup of unregistered objects uploaded < 15 minutes ago
CREATE POLICY "Ticket attachments private delete policy"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'ticket-attachments'
    AND auth.uid() IS NOT NULL
    AND public.auth_current_user_id() IS NOT NULL
    AND name NOT LIKE '%..%'
    AND name NOT LIKE '/%'
    AND name NOT LIKE '%/'
    AND name NOT LIKE '%//%'
    AND array_length(storage.foldername(name), 1) = 3
    AND (
      owner_id = auth.uid()::text
      OR (owner_id IS NULL AND owner = auth.uid())
    )
    AND created_at >= (NOW() - INTERVAL '15 minutes')
    AND (
      public.auth_is_super_admin()
      OR (storage.foldername(name))[1] = public.auth_current_user_college_id()::text
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.attachments a
      WHERE a.file_path = storage.objects.name
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.problems p
      WHERE p.resolution_proof_url = storage.objects.name
         OR p.photo_url = storage.objects.name
    )
  );

-- ============================================================================
-- 6. Additive Performance Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_users_college_role ON public.users (college_id, role);
CREATE INDEX IF NOT EXISTS idx_assignments_problem ON public.problem_assignments (problem_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_status_history_problem ON public.problem_status_history (problem_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_comments_problem ON public.problem_comments (problem_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_attachments_problem ON public.attachments (problem_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_confirmations_problem ON public.reporter_confirmations (problem_id, confirmed_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications (user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);
