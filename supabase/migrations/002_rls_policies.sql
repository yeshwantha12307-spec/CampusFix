-- CampusFix AI - Phase 1 Tenant-Scoped Row-Level Security (RLS) Policies
-- Execute in Supabase Dashboard -> SQL Editor AFTER 001_initial_schema.sql (step 2 of 3).
-- Security Principles:
--   1. Authorization relies exclusively on auth.uid() + database-stored profile role/tenant_id.
--   2. Never trust client-provided roles or allow anonymous writes.
--   3. Private complaint evidence is restricted to the reporter, uploader, assigned staff, and tenant admins/coordinators.
--   4. Audit logs are strictly append-only (no UPDATE/DELETE policies).

-- ============================================================================
-- Helper Functions (SECURITY DEFINER to avoid recursive RLS lookups on profiles)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_user_tenant_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id
  FROM public.profiles
  WHERE id = auth.uid() AND is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid() AND is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'superadmin', FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin(target_tenant UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_superadmin()
    OR (
      public.current_user_tenant_id() = target_tenant
      AND public.current_user_role() = 'admin'
    );
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_staff_or_above(target_tenant UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_superadmin()
    OR (
      public.current_user_tenant_id() = target_tenant
      AND public.current_user_role() IN ('staff', 'coordinator', 'admin')
    );
$$;

-- ============================================================================
-- Enable Row-Level Security on all 12 tables
-- ============================================================================

ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sla_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reassignment_requests ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. tenants
-- ============================================================================

CREATE POLICY tenants_select_own_or_superadmin
  ON public.tenants FOR SELECT TO authenticated
  USING (id = public.current_user_tenant_id() OR public.is_superadmin());

CREATE POLICY tenants_insert_superadmin_only
  ON public.tenants FOR INSERT TO authenticated
  WITH CHECK (public.is_superadmin());

CREATE POLICY tenants_update_superadmin_only
  ON public.tenants FOR UPDATE TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

-- ============================================================================
-- 2. departments
-- ============================================================================

CREATE POLICY departments_select_tenant
  ON public.departments FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant_id() OR public.is_superadmin());

CREATE POLICY departments_manage_admin
  ON public.departments FOR ALL TO authenticated
  USING (public.is_tenant_admin(tenant_id))
  WITH CHECK (public.is_tenant_admin(tenant_id));

-- ============================================================================
-- 3. profiles (Prevent self-escalation of role or tenant_id)
-- ============================================================================

CREATE POLICY profiles_select_same_tenant
  ON public.profiles FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

CREATE POLICY profiles_update_self_safe
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND tenant_id = public.current_user_tenant_id()
    AND role = public.current_user_role()
  );

CREATE POLICY profiles_manage_admin
  ON public.profiles FOR ALL TO authenticated
  USING (public.is_tenant_admin(tenant_id))
  WITH CHECK (
    public.is_superadmin()
    OR (
      public.is_tenant_admin(tenant_id)
      AND role <> 'superadmin'
    )
  );

-- ============================================================================
-- 4. campus_locations
-- ============================================================================

CREATE POLICY locations_select_tenant
  ON public.campus_locations FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant_id() OR public.is_superadmin());

CREATE POLICY locations_manage_admin
  ON public.campus_locations FOR ALL TO authenticated
  USING (public.is_tenant_admin(tenant_id))
  WITH CHECK (public.is_tenant_admin(tenant_id));

-- ============================================================================
-- 5. incidents
-- ============================================================================

CREATE POLICY incidents_select_tenant
  ON public.incidents FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant_id() OR public.is_superadmin());

CREATE POLICY incidents_manage_admin
  ON public.incidents FOR ALL TO authenticated
  USING (public.is_tenant_admin(tenant_id))
  WITH CHECK (public.is_tenant_admin(tenant_id));

-- ============================================================================
-- 6. complaints
-- ============================================================================

CREATE POLICY complaints_select_tenant
  ON public.complaints FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant_id() OR public.is_superadmin());

CREATE POLICY complaints_insert_reporter
  ON public.complaints FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND reporter_id = auth.uid()
  );

CREATE POLICY complaints_update_staff_or_reporter
  ON public.complaints FOR UPDATE TO authenticated
  USING (
    public.is_tenant_staff_or_above(tenant_id)
    OR (
      tenant_id = public.current_user_tenant_id()
      AND reporter_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_tenant_staff_or_above(tenant_id)
    OR (
      tenant_id = public.current_user_tenant_id()
      AND reporter_id = auth.uid()
      AND status IN ('Resolved', 'Reopened')
    )
  );

-- ============================================================================
-- 7. complaint_evidence (Private evidence: restricted to reporter, uploader, assigned staff, coordinator/admin)
-- ============================================================================

CREATE POLICY evidence_select_authorized
  ON public.complaint_evidence FOR SELECT TO authenticated
  USING (
    public.is_superadmin()
    OR (
      tenant_id = public.current_user_tenant_id()
      AND (
        uploaded_by = auth.uid()
        OR public.current_user_role() IN ('coordinator', 'admin')
        OR EXISTS (
          SELECT 1
          FROM public.complaints c
          WHERE c.id = complaint_evidence.complaint_id
            AND c.tenant_id = public.current_user_tenant_id()
            AND (
              c.reporter_id = auth.uid()
              OR c.assigned_staff_id = auth.uid()
            )
        )
      )
    )
  );

CREATE POLICY evidence_insert_authorized
  ON public.complaint_evidence FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND uploaded_by = auth.uid()
    AND (
      public.is_tenant_staff_or_above(tenant_id)
      OR EXISTS (
        SELECT 1
        FROM public.complaints c
        WHERE c.id = complaint_evidence.complaint_id
          AND c.tenant_id = public.current_user_tenant_id()
          AND c.reporter_id = auth.uid()
      )
    )
  );

-- ============================================================================
-- 8. notifications
-- ============================================================================

CREATE POLICY notifications_select_recipient
  ON public.notifications FOR SELECT TO authenticated
  USING (
    public.is_superadmin()
    OR (
      tenant_id = public.current_user_tenant_id()
      AND (
        user_id = auth.uid()
        OR target_role = 'all'
        OR target_role = public.current_user_role()
      )
    )
  );

CREATE POLICY notifications_insert_tenant
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

CREATE POLICY notifications_update_read_own
  ON public.notifications FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_user_tenant_id()
    AND (
      user_id = auth.uid()
      OR target_role = public.current_user_role()
      OR target_role = 'all'
    )
  )
  WITH CHECK (tenant_id = public.current_user_tenant_id());

-- ============================================================================
-- 9. audit_logs (Immutable append-only ledger)
-- ============================================================================

CREATE POLICY audit_logs_select_authorized
  ON public.audit_logs FOR SELECT TO authenticated
  USING (
    public.is_superadmin()
    OR (
      tenant_id = public.current_user_tenant_id()
      AND (
        public.current_user_role() IN ('coordinator', 'admin')
        OR EXISTS (
          SELECT 1
          FROM public.complaints c
          WHERE c.id = audit_logs.complaint_id
            AND c.reporter_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY audit_logs_insert_actor
  ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND actor_id = auth.uid()
    AND actor_role = public.current_user_role()
  );

-- ============================================================================
-- 10. sla_rules
-- ============================================================================

CREATE POLICY sla_rules_select_tenant
  ON public.sla_rules FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant_id() OR public.is_superadmin());

CREATE POLICY sla_rules_manage_admin
  ON public.sla_rules FOR ALL TO authenticated
  USING (public.is_tenant_admin(tenant_id))
  WITH CHECK (public.is_tenant_admin(tenant_id));

-- ============================================================================
-- 11. routing_rules
-- ============================================================================

CREATE POLICY routing_rules_select_tenant
  ON public.routing_rules FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant_id() OR public.is_superadmin());

CREATE POLICY routing_rules_manage_admin
  ON public.routing_rules FOR ALL TO authenticated
  USING (public.is_tenant_admin(tenant_id))
  WITH CHECK (public.is_tenant_admin(tenant_id));

-- ============================================================================
-- 12. reassignment_requests
-- ============================================================================

CREATE POLICY reassignments_select_staff_or_admin
  ON public.reassignment_requests FOR SELECT TO authenticated
  USING (public.is_tenant_staff_or_above(tenant_id));

CREATE POLICY reassignments_insert_staff_or_coordinator
  ON public.reassignment_requests FOR INSERT TO authenticated
  WITH CHECK (
    public.is_tenant_staff_or_above(tenant_id)
    AND requested_by = auth.uid()
  );

CREATE POLICY reassignments_update_admin_only
  ON public.reassignment_requests FOR UPDATE TO authenticated
  USING (public.is_tenant_admin(tenant_id))
  WITH CHECK (public.is_tenant_admin(tenant_id));

