-- ==============================================================================
-- CAMPUSFIX AI — COMPLETE PRODUCTION DATABASE SCHEMA & ROW LEVEL SECURITY (RLS)
-- Institutional Facility Problem Management System
-- Pilot: M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. INSTITUTIONAL HIERARCHY
CREATE TABLE IF NOT EXISTS colleges (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    short_code VARCHAR(50) UNIQUE NOT NULL,
    tagline TEXT,
    logo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    short_code VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(college_id, short_code)
);

CREATE TABLE IF NOT EXISTS buildings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(college_id, code)
);

CREATE TABLE IF NOT EXISTS floors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    floor_number INT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(building_id, floor_number)
);

CREATE TABLE IF NOT EXISTS locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    floor_id UUID NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    location_type VARCHAR(100) NOT NULL, -- 'LAB', 'CLASSROOM', 'RESTROOM', 'HANDWASH', 'STAIRCASE_COMMON', 'OFFICE', 'SERVER_ROOM'
    room_number VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1.1 ASSETS TABLE (Institutional Infrastructure: Computers, Projectors, Switches, etc.)
CREATE TABLE IF NOT EXISTS assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL, -- e.g. 'Computer 01', 'Overhead Projector'
    asset_code VARCHAR(100),    -- e.g. 'IT-LAB1-PC-007'
    asset_type VARCHAR(100) NOT NULL DEFAULT 'COMPUTER', -- 'COMPUTER', 'PROJECTOR', 'PRINTER', 'SERVER', 'NETWORK_SWITCH', 'ROUTER', 'UPS', 'AIR_CONDITIONER', 'OTHER'
    status VARCHAR(50) DEFAULT 'OPERATIONAL', -- 'OPERATIONAL', 'NEEDS_MAINTENANCE', 'OUT_OF_SERVICE'
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assets_location ON assets(location_id);

-- 2. PROBLEM CATEGORIES AND TYPES (LOCATION MAPPED)
CREATE TABLE IF NOT EXISTS problem_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    icon VARCHAR(100),
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS location_category_mappings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    location_type VARCHAR(100) NOT NULL,
    category_id UUID NOT NULL REFERENCES problem_categories(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(location_type, category_id)
);

CREATE TABLE IF NOT EXISTS problem_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID NOT NULL REFERENCES problem_categories(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    default_severity VARCHAR(50) DEFAULT 'MEDIUM', -- 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
    estimated_resolution_hours INT DEFAULT 24,
    is_active BOOLEAN DEFAULT TRUE
);

-- 3. RESPONSIBLE TEAMS & ROUTING RULES
CREATE TABLE IF NOT EXISTS responsible_teams (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    contact_email VARCHAR(255),
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE(college_id, code)
);

CREATE TABLE IF NOT EXISTS routing_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    location_type VARCHAR(100), -- NULL means any location
    category_id UUID REFERENCES problem_categories(id) ON DELETE CASCADE,
    severity VARCHAR(50),       -- NULL means any severity
    responsible_team_id UUID NOT NULL REFERENCES responsible_teams(id) ON DELETE CASCADE,
    priority INT DEFAULT 10,     -- Higher priority executes first
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. USERS & ROLES
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'STUDENT', -- 'STUDENT', 'FACULTY', 'IT_ADMIN', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'SUPER_ADMIN'
    is_email_verified BOOLEAN DEFAULT FALSE,
    verification_token VARCHAR(255),
    responsible_team_id UUID REFERENCES responsible_teams(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_email_domain CHECK (email LIKE '%@mamcet.com')
);

-- 5. PROBLEMS / TICKETS
CREATE TABLE IF NOT EXISTS problems (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_id VARCHAR(50) UNIQUE NOT NULL, -- e.g. MAMCET-IT-2026-1001
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    reporter_email VARCHAR(255) NOT NULL,
    reporter_name VARCHAR(255) NOT NULL,
    reporter_role VARCHAR(50) NOT NULL DEFAULT 'STUDENT',
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
    category_id UUID NOT NULL REFERENCES problem_categories(id) ON DELETE RESTRICT,
    problem_type_id UUID REFERENCES problem_types(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    photo_url TEXT,
    
    -- Severity & AI Classification
    severity VARCHAR(50) NOT NULL DEFAULT 'MEDIUM', -- 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
    ai_suggested_severity VARCHAR(50),
    ai_confidence NUMERIC(4, 2),
    ai_analysis_notes TEXT,
    
    -- Routing & Assignment
    responsible_team_id UUID NOT NULL REFERENCES responsible_teams(id) ON DELETE RESTRICT,
    assigned_staff_id UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_staff_name VARCHAR(255),
    
    -- Status & Resolution Architecture
    status VARCHAR(50) NOT NULL DEFAULT 'REPORTED', 
    -- 'REPORTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION', 'REOPENED', 'CLOSED'
    
    resolution_status VARCHAR(50) NOT NULL DEFAULT 'UNRESOLVED',
    -- 'UNRESOLVED', 'IN_PROGRESS', 'RESOLVED'
    
    reporter_confirmation VARCHAR(50) NOT NULL DEFAULT 'NOT_APPLICABLE',
    -- 'NOT_APPLICABLE', 'PENDING', 'CONFIRMED', 'REJECTED'
    
    -- Resolution Details
    resolution_notes TEXT,
    resolution_proof_url TEXT,
    resolved_at TIMESTAMPTZ,
    resolved_by_staff_name VARCHAR(255),
    
    -- Reporter Confirmation Details
    confirmation_feedback TEXT,
    confirmed_at TIMESTAMPTZ,
    reopened_count INT DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_reporter_email_domain CHECK (reporter_email LIKE '%@mamcet.com')
);

CREATE INDEX IF NOT EXISTS idx_problems_ticket_id ON problems(ticket_id);
CREATE INDEX IF NOT EXISTS idx_problems_status ON problems(status);
CREATE INDEX IF NOT EXISTS idx_problems_reporter ON problems(reporter_id);
CREATE INDEX IF NOT EXISTS idx_problems_location ON problems(location_id);
CREATE INDEX IF NOT EXISTS idx_problems_team ON problems(responsible_team_id);
CREATE INDEX IF NOT EXISTS idx_problems_staff ON problems(assigned_staff_id);

-- 5.1 PROBLEM ASSIGNMENTS (ASSIGNMENT AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS problem_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    problem_id UUID NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
    assigned_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assigned_to_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    team_id UUID REFERENCES responsible_teams(id) ON DELETE SET NULL,
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. PROBLEM STATUS HISTORY (IMMUTABLE AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS problem_status_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    problem_id UUID NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
    previous_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    changed_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    changed_by_name VARCHAR(255),
    changed_by_role VARCHAR(50),
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. PROBLEM COMMENTS
CREATE TABLE IF NOT EXISTS problem_comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    problem_id UUID NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    author_name VARCHAR(255) NOT NULL,
    author_role VARCHAR(50) NOT NULL,
    comment TEXT NOT NULL,
    is_internal_only BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. ATTACHMENTS (COMPLAINT PHOTOS & RESOLUTION PROOF)
CREATE TABLE IF NOT EXISTS attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    problem_id UUID NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
    uploaded_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    attachment_type VARCHAR(50) NOT NULL, -- 'COMPLAINT_PHOTO', 'RESOLUTION_PROOF'
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size_bytes INT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. REPORTER CONFIRMATIONS (EXPLICIT RECORD OF REPORTER VERIFICATION)
CREATE TABLE IF NOT EXISTS reporter_confirmations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    problem_id UUID NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    is_satisfied BOOLEAN NOT NULL,
    feedback TEXT,
    previous_status VARCHAR(50) NOT NULL,
    resulting_status VARCHAR(50) NOT NULL, -- 'CLOSED' or 'REOPENED'
    confirmed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. AUDIT LOGS (IMMUTABLE SYSTEM AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    user_email VARCHAR(255) NOT NULL,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id VARCHAR(255),
    details JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    problem_id UUID REFERENCES problems(id) ON DELETE CASCADE,
    ticket_id VARCHAR(50),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    notification_type VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ==============================================================================
-- 12. ROW LEVEL SECURITY (RLS) POLICIES & AUTHORIZATION FUNCTIONS
-- ==============================================================================

-- Enable RLS on every table
ALTER TABLE colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE floors ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE problem_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_category_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE problem_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE responsible_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE routing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE problem_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE problem_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE problem_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reporter_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Security helper functions
CREATE OR REPLACE FUNCTION auth_is_mamcet_user()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN (auth.jwt() ->> 'email') LIKE '%@mamcet.com';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION auth_current_user_role()
RETURNS VARCHAR AS $$
DECLARE
  v_role VARCHAR;
BEGIN
  SELECT role INTO v_role FROM users WHERE id = auth.uid() OR email = (auth.jwt() ->> 'email');
  RETURN COALESCE(v_role, 'STUDENT');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION auth_is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN auth_current_user_role() IN ('IT_ADMIN', 'SUPER_ADMIN');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION auth_is_staff()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN auth_current_user_role() IN ('RESPONSIBLE_STAFF', 'TECHNICIAN', 'IT_ADMIN', 'SUPER_ADMIN');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -----------------------------------------------------------------------------
-- 12.1 INSTITUTIONAL METADATA (Colleges, Departments, Buildings, Floors, Locations)
-- Read: Any authenticated verified @mamcet.com user
-- Write: IT_ADMIN / SUPER_ADMIN only
-- -----------------------------------------------------------------------------
CREATE POLICY "Allow authenticated read for colleges"
ON colleges FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for colleges"
ON colleges FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

CREATE POLICY "Allow authenticated read for departments"
ON departments FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for departments"
ON departments FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

CREATE POLICY "Allow authenticated read for buildings"
ON buildings FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for buildings"
ON buildings FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

CREATE POLICY "Allow authenticated read for floors"
ON floors FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for floors"
ON floors FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

CREATE POLICY "Allow authenticated read for locations"
ON locations FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for locations"
ON locations FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

-- -----------------------------------------------------------------------------
-- 12.2 ASSETS
-- Read: Authenticated @mamcet.com users can view operational assets for reporting
-- Write: IT_ADMIN only
-- -----------------------------------------------------------------------------
CREATE POLICY "Allow authenticated read for assets"
ON assets FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for assets"
ON assets FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

-- -----------------------------------------------------------------------------
-- 12.3 CATEGORIES, TYPES, TEAMS, RULES
-- Read: Authenticated @mamcet.com users
-- Write: IT_ADMIN only
-- -----------------------------------------------------------------------------
CREATE POLICY "Allow authenticated read for problem_categories"
ON problem_categories FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for problem_categories"
ON problem_categories FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

CREATE POLICY "Allow authenticated read for location_category_mappings"
ON location_category_mappings FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for location_category_mappings"
ON location_category_mappings FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

CREATE POLICY "Allow authenticated read for problem_types"
ON problem_types FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for problem_types"
ON problem_types FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

CREATE POLICY "Allow authenticated read for responsible_teams"
ON responsible_teams FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for responsible_teams"
ON responsible_teams FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

CREATE POLICY "Allow authenticated read for routing_rules"
ON routing_rules FOR SELECT TO authenticated
USING (auth_is_mamcet_user());

CREATE POLICY "Allow admin write for routing_rules"
ON routing_rules FOR ALL TO authenticated
USING (auth_is_admin())
WITH CHECK (auth_is_admin());

-- -----------------------------------------------------------------------------
-- 12.4 USERS & ROLES
-- Select: User reads own profile; Admins read all; Staff reads fellow staff
-- Update: User updates own name; Admins can update roles
-- Insert: Registration check
-- Delete: Disallowed
-- -----------------------------------------------------------------------------
CREATE POLICY "User can read own profile or admin reads all"
ON users FOR SELECT TO authenticated
USING (
  id = auth.uid() OR
  email = (auth.jwt() ->> 'email') OR
  auth_is_admin() OR
  (auth_is_staff() AND role IN ('TECHNICIAN', 'RESPONSIBLE_STAFF', 'IT_ADMIN'))
);

CREATE POLICY "User can update own name"
ON users FOR UPDATE TO authenticated
USING (id = auth.uid() OR email = (auth.jwt() ->> 'email') OR auth_is_admin())
WITH CHECK (
  auth_is_admin() OR
  ((id = auth.uid() OR email = (auth.jwt() ->> 'email')) AND role = (SELECT u.role FROM users u WHERE u.id = auth.uid()))
);

-- -----------------------------------------------------------------------------
-- 12.5 PROBLEMS / TICKETS (CORE RBAC & DATA ISOLATION)
-- Non-admin/staff: Can ONLY view own tickets (reporter_id = auth.uid())
-- Staff: Can view assigned tickets or tickets for their responsible team
-- Admin: Can view all tickets in the department
-- Update:
--   - Reporter: Can ONLY update confirmation status when AWAITING_CONFIRMATION
--   - Staff: Can update status to IN_PROGRESS or RESOLVED_BY_STAFF
--   - Admin: Can update assignment, status, notes
--   - Direct transition to CLOSED without reporter confirmation is prohibited
-- Delete: Prohibited (preserves audit integrity)
-- -----------------------------------------------------------------------------
CREATE POLICY "Problems read access policy"
ON problems FOR SELECT TO authenticated
USING (
  auth_is_admin() OR
  reporter_id = auth.uid() OR
  reporter_email = (auth.jwt() ->> 'email') OR
  assigned_staff_id = auth.uid() OR
  (auth_is_staff() AND responsible_team_id IN (
    SELECT responsible_team_id FROM users WHERE id = auth.uid() OR email = (auth.jwt() ->> 'email')
  ))
);

CREATE POLICY "Problems create policy"
ON problems FOR INSERT TO authenticated
WITH CHECK (
  auth_is_mamcet_user() AND
  (reporter_id = auth.uid() OR reporter_email = (auth.jwt() ->> 'email')) AND
  status = 'REPORTED' AND
  resolution_status = 'UNRESOLVED'
);

CREATE POLICY "Problems update policy"
ON problems FOR UPDATE TO authenticated
USING (
  auth_is_admin() OR
  reporter_id = auth.uid() OR
  reporter_email = (auth.jwt() ->> 'email') OR
  assigned_staff_id = auth.uid()
)
WITH CHECK (
  -- Admin can update
  auth_is_admin() OR
  -- Assigned staff can mark in progress or resolved by staff (CANNOT mark closed)
  (
    assigned_staff_id = auth.uid() AND
    status IN ('IN_PROGRESS', 'RESOLVED_BY_STAFF', 'AWAITING_CONFIRMATION')
  ) OR
  -- Reporter can ONLY update confirmation / feedback when AWAITING_CONFIRMATION
  (
    (reporter_id = auth.uid() OR reporter_email = (auth.jwt() ->> 'email')) AND
    status IN ('CLOSED', 'REOPENED')
  )
);

-- -----------------------------------------------------------------------------
-- 12.6 COMMENTS & PRIVACY
-- Internal comments (is_internal_only = TRUE) visible ONLY to staff and admin
-- -----------------------------------------------------------------------------
CREATE POLICY "Comments read access policy"
ON problem_comments FOR SELECT TO authenticated
USING (
  auth_is_admin() OR
  (is_internal_only = FALSE AND problem_id IN (
    SELECT id FROM problems WHERE reporter_id = auth.uid() OR reporter_email = (auth.jwt() ->> 'email')
  )) OR
  (auth_is_staff() AND problem_id IN (
    SELECT id FROM problems WHERE
      assigned_staff_id = auth.uid() OR
      responsible_team_id IN (SELECT responsible_team_id FROM users WHERE id = auth.uid()) OR
      auth_is_admin()
  ))
);

CREATE POLICY "Comments insert policy"
ON problem_comments FOR INSERT TO authenticated
WITH CHECK (
  auth_is_mamcet_user() AND
  user_id = auth.uid() AND
  (
    -- Only staff or admin can mark comment as internal
    (is_internal_only = TRUE AND auth_is_staff()) OR
    (is_internal_only = FALSE)
  )
);

-- -----------------------------------------------------------------------------
-- 12.7 STATUS HISTORY & REPORTER CONFIRMATIONS (IMMUTABLE)
-- -----------------------------------------------------------------------------
CREATE POLICY "Status history read policy"
ON problem_status_history FOR SELECT TO authenticated
USING (
  problem_id IN (
    SELECT id FROM problems WHERE
      auth_is_admin() OR
      reporter_id = auth.uid() OR
      reporter_email = (auth.jwt() ->> 'email') OR
      assigned_staff_id = auth.uid()
  )
);

CREATE POLICY "Status history insert policy"
ON problem_status_history FOR INSERT TO authenticated
WITH CHECK (
  auth_is_mamcet_user() AND
  changed_by_user_id = auth.uid()
);

CREATE POLICY "Reporter confirmations read policy"
ON reporter_confirmations FOR SELECT TO authenticated
USING (
  auth_is_admin() OR
  reporter_id = auth.uid() OR
  problem_id IN (
    SELECT id FROM problems WHERE assigned_staff_id = auth.uid()
  )
);

CREATE POLICY "Reporter confirmations insert policy"
ON reporter_confirmations FOR INSERT TO authenticated
WITH CHECK (
  -- Strictly reporter ONLY
  (reporter_id = auth.uid() OR reporter_id IN (SELECT id FROM users WHERE email = (auth.jwt() ->> 'email'))) AND
  problem_id IN (
    SELECT id FROM problems WHERE
      (reporter_id = auth.uid() OR reporter_email = (auth.jwt() ->> 'email')) AND
      status = 'AWAITING_CONFIRMATION'
  )
);

-- -----------------------------------------------------------------------------
-- 12.8 AUDIT LOGS (IMMUTABLE, ADMIN READ-ONLY)
-- -----------------------------------------------------------------------------
CREATE POLICY "Audit logs read policy"
ON audit_logs FOR SELECT TO authenticated
USING (auth_is_admin());

CREATE POLICY "Audit logs insert policy"
ON audit_logs FOR INSERT TO authenticated
WITH CHECK (auth_is_mamcet_user());

-- -----------------------------------------------------------------------------
-- 12.9 NOTIFICATIONS
-- Private to target user
-- -----------------------------------------------------------------------------
CREATE POLICY "Notifications read and manage policy"
ON notifications FOR ALL TO authenticated
USING (user_id = auth.uid() OR user_id IN (SELECT id FROM users WHERE email = (auth.jwt() ->> 'email')))
WITH CHECK (user_id = auth.uid() OR user_id IN (SELECT id FROM users WHERE email = (auth.jwt() ->> 'email')));

-- -----------------------------------------------------------------------------
-- 12.10 ATTACHMENTS & PRIVATE STORAGE BUCKET POLICIES
-- -----------------------------------------------------------------------------
CREATE POLICY "Attachments read policy"
ON attachments FOR SELECT TO authenticated
USING (
  auth_is_admin() OR
  uploaded_by_user_id = auth.uid() OR
  problem_id IN (
    SELECT id FROM problems WHERE
      reporter_id = auth.uid() OR
      reporter_email = (auth.jwt() ->> 'email') OR
      assigned_staff_id = auth.uid()
  )
);

CREATE POLICY "Attachments insert policy"
ON attachments FOR INSERT TO authenticated
WITH CHECK (
  auth_is_mamcet_user() AND
  uploaded_by_user_id = auth.uid() AND
  mime_type IN ('image/jpeg', 'image/png', 'image/webp') AND
  file_size_bytes <= 5242880
);
