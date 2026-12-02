-- CampusFix AI - Phase 1 Initial PostgreSQL Schema
-- Safe, idempotent migration (non-destructive: no DROP/TRUNCATE statements).
-- Execute in Supabase Dashboard -> SQL Editor (step 1 of 3).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Tenants (Multi-college SaaS isolation boundary)
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'trial')),
  environment TEXT NOT NULL DEFAULT 'Production' CHECK (environment IN ('Live Demo', 'Production', 'Staging')),
  domain TEXT,
  city TEXT,
  state TEXT,
  admin_name TEXT,
  admin_email TEXT,
  phone TEXT,
  logo_url TEXT,
  theme_color TEXT DEFAULT '#1d4ed8',
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Departments (Academic & Service departments per tenant)
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  department_type TEXT NOT NULL DEFAULT 'Academic' CHECK (department_type IN ('Academic', 'Service')),
  head_name TEXT,
  head_email TEXT,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

-- 3. Profiles (Authenticated user metadata bound to auth.users and tenant_id)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (
    role IN ('student', 'faculty', 'staff', 'coordinator', 'admin', 'superadmin')
  ),
  register_number TEXT,
  employee_id TEXT,
  designation TEXT,
  academic_year TEXT,
  section TEXT,
  phone TEXT,
  residence_type TEXT CHECK (residence_type IN ('Hostel', 'Day Scholar')),
  hostel_room TEXT,
  avatar_url TEXT,
  responsibilities TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Campus Locations (Buildings, floors, rooms & QR plaques per tenant)
CREATE TABLE IF NOT EXISTS public.campus_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  building TEXT NOT NULL,
  floor TEXT NOT NULL,
  room TEXT NOT NULL,
  location_type TEXT NOT NULL CHECK (
    location_type IN ('Classroom', 'Lab', 'Office', 'Hostel', 'Common Area', 'Washroom', 'Cafeteria')
  ),
  qr_code TEXT NOT NULL,
  description TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, qr_code)
);

-- 5. Incidents (Campus-wide outages grouping related complaints)
CREATE TABLE IF NOT EXISTS public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  incident_code TEXT NOT NULL,
  title TEXT NOT NULL,
  block TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Medium')),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Investigating', 'Active', 'Resolved')),
  affected_count INTEGER NOT NULL DEFAULT 1 CHECK (affected_count >= 0),
  notice_message TEXT NOT NULL,
  declared_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  declared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, incident_code)
);

-- 6. Complaints (Core work orders & lifecycle tracking)
CREATE TABLE IF NOT EXISTS public.complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  ticket_number TEXT NOT NULL,
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  location_id UUID REFERENCES public.campus_locations(id) ON DELETE SET NULL,
  reported_department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  responsible_department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  parent_incident_id UUID REFERENCES public.incidents(id) ON DELETE SET NULL,

  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  sub_category TEXT,
  building TEXT NOT NULL,
  floor TEXT NOT NULL,
  room TEXT NOT NULL,
  qr_code_scanned TEXT,
  reporter_year TEXT,
  responsible_team TEXT,

  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Critical', 'High', 'Medium', 'Low')),
  severity INTEGER NOT NULL DEFAULT 5 CHECK (severity BETWEEN 1 AND 10),
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (
    status IN (
      'Submitted',
      'AI Analyzed',
      'Assigned',
      'Accepted',
      'In Progress',
      'Work Completed',
      'Student Verification',
      'Resolved',
      'Rejected',
      'Escalated',
      'Reopened',
      'Open'
    )
  ),
  verification_status TEXT NOT NULL DEFAULT 'Pending Verification' CHECK (
    verification_status IN ('Unverified', 'Pending Verification', 'Verified', 'Reopened')
  ),

  -- AI Diagnostic & Routing Metadata
  ai_confidence INTEGER CHECK (ai_confidence BETWEEN 0 AND 100),
  ai_sentiment TEXT CHECK (ai_sentiment IN ('Frustrated', 'Urgent', 'Neutral', 'Concerning')),
  ai_summary TEXT,
  ai_recommendation TEXT,
  ai_reasoning_summary TEXT,
  is_cross_department BOOLEAN NOT NULL DEFAULT FALSE,
  requires_admin_review BOOLEAN NOT NULL DEFAULT FALSE,

  -- SLA & Escalation
  sla_deadline TIMESTAMPTZ,
  sla_total_hours INTEGER NOT NULL DEFAULT 24 CHECK (sla_total_hours > 0),
  sla_is_breached BOOLEAN NOT NULL DEFAULT FALSE,
  sla_escalated_level TEXT NOT NULL DEFAULT 'none' CHECK (
    sla_escalated_level IN ('none', 'coordinator', 'admin')
  ),
  is_escalated_to_hod BOOLEAN NOT NULL DEFAULT FALSE,
  escalation_reason TEXT,

  -- Lifecycle Timestamps
  routed_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,

  -- Resolution, Verification & Duplicate Merge
  resolution_details TEXT,
  student_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  student_rating INTEGER CHECK (student_rating BETWEEN 1 AND 5),
  student_feedback_comment TEXT,
  reopen_reason TEXT,
  affected_students_count INTEGER NOT NULL DEFAULT 1 CHECK (affected_students_count >= 1),
  subscriber_ids UUID[] NOT NULL DEFAULT '{}',
  timeline JSONB NOT NULL DEFAULT '[]'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, ticket_number)
);

-- 7. Complaint Evidence (Private evidence metadata pointing to Supabase Storage objects)
CREATE TABLE IF NOT EXISTS public.complaint_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  evidence_type TEXT NOT NULL CHECK (evidence_type IN ('initial', 'before', 'after', 'reopen')),
  storage_bucket TEXT NOT NULL DEFAULT 'complaint-evidence',
  storage_path TEXT NOT NULL,
  label TEXT,
  notes TEXT,
  is_live_capture BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Notifications (User & role alerts per tenant)
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_role TEXT CHECK (
    target_role IN ('student', 'faculty', 'staff', 'coordinator', 'admin', 'superadmin', 'all')
  ),
  complaint_id UUID REFERENCES public.complaints(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT NOT NULL CHECK (
    notification_type IN (
      'assignment',
      'status_change',
      'urgent_alert',
      'resolution',
      'verification_request',
      'reopened',
      'duplicate_merged',
      'incident_alert'
    )
  ),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Audit Logs (Append-only accountability ledger per tenant)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  complaint_id UUID REFERENCES public.complaints(id) ON DELETE SET NULL,
  ticket_number TEXT,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  previous_value TEXT,
  new_value TEXT,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. SLA Rules (Per-tenant priority SLA targets)
CREATE TABLE IF NOT EXISTS public.sla_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  priority TEXT NOT NULL CHECK (priority IN ('Critical', 'High', 'Medium', 'Low')),
  max_resolution_hours INTEGER NOT NULL CHECK (max_resolution_hours > 0),
  warn_threshold_hours NUMERIC(6, 2) NOT NULL CHECK (warn_threshold_hours >= 0),
  auto_escalate BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, priority)
);

-- 11. Routing Rules (Configurable department/team auto-dispatch rules per tenant)
CREATE TABLE IF NOT EXISTS public.routing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  sub_category TEXT,
  responsible_department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  responsible_team TEXT NOT NULL,
  default_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Critical', 'High', 'Medium', 'Low')),
  sla_hours INTEGER NOT NULL DEFAULT 24 CHECK (sla_hours > 0),
  keywords TEXT[] NOT NULL DEFAULT '{}',
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Reassignment Requests (Cross-department transfer approval workflow)
CREATE TABLE IF NOT EXISTS public.reassignment_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  from_department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  to_department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  to_team TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_departments_tenant ON public.departments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_profiles_tenant_role ON public.profiles (tenant_id, role);
CREATE INDEX IF NOT EXISTS idx_locations_tenant_building ON public.campus_locations (tenant_id, building);
CREATE INDEX IF NOT EXISTS idx_complaints_tenant_status ON public.complaints (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_complaints_tenant_reporter ON public.complaints (tenant_id, reporter_id);
CREATE INDEX IF NOT EXISTS idx_complaints_tenant_staff ON public.complaints (tenant_id, assigned_staff_id);
CREATE INDEX IF NOT EXISTS idx_complaints_sla_deadline ON public.complaints (tenant_id, sla_deadline) WHERE status <> 'Resolved';
CREATE INDEX IF NOT EXISTS idx_evidence_complaint ON public.complaint_evidence (tenant_id, complaint_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications (tenant_id, user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_complaint ON public.audit_logs (tenant_id, complaint_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_routing_rules_tenant_active ON public.routing_rules (tenant_id, is_active);
CREATE INDEX IF NOT EXISTS idx_incidents_tenant_status ON public.incidents (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_reassignments_tenant_status ON public.reassignment_requests (tenant_id, status);

-- updated_at Triggers
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'tenants',
    'departments',
    'profiles',
    'campus_locations',
    'incidents',
    'complaints',
    'sla_rules',
    'routing_rules',
    'reassignment_requests'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger WHERE tgname = format('trg_%s_updated_at', tbl)
    ) THEN
      EXECUTE format(
        'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
        tbl,
        tbl
      );
    END IF;
  END LOOP;
END;
$$;

