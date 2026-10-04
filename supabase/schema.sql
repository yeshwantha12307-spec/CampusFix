-- ==============================================================================
-- CAMPUSFIX AI — DATABASE SCHEMA (PostgreSQL / Supabase)
-- Institutional Facility Problem Management System
-- Pilot: M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. INSTITUTIONAL HIERARCHY
CREATE TABLE colleges (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    short_code VARCHAR(50) UNIQUE NOT NULL,
    tagline TEXT,
    logo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    short_code VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(college_id, short_code)
);

CREATE TABLE buildings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(college_id, code)
);

CREATE TABLE floors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    floor_number INT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(building_id, floor_number)
);

CREATE TABLE locations (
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

-- 1.1 ASSETS TABLE (Generic Campus Infrastructure Assets: Computers, Projectors, Switches, etc.)
CREATE TABLE assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL, -- e.g. 'Computer 01', 'Overhead Projector'
    asset_code VARCHAR(100),    -- e.g. 'IT-LAB1-PC-007' (configurable)
    asset_type VARCHAR(100) NOT NULL DEFAULT 'COMPUTER', -- 'COMPUTER', 'PROJECTOR', 'PRINTER', 'SERVER', 'NETWORK_SWITCH', 'ROUTER', 'UPS', 'AIR_CONDITIONER', 'OTHER'
    status VARCHAR(50) DEFAULT 'OPERATIONAL', -- 'OPERATIONAL', 'NEEDS_MAINTENANCE', 'OUT_OF_SERVICE'
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_assets_location ON assets(location_id);

-- 2. PROBLEM CATEGORIES AND TYPES (LOCATION MAPPED)
CREATE TABLE problem_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    icon VARCHAR(100),
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE location_category_mappings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    location_type VARCHAR(100) NOT NULL,
    category_id UUID NOT NULL REFERENCES problem_categories(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(location_type, category_id)
);

CREATE TABLE problem_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID NOT NULL REFERENCES problem_categories(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    default_severity VARCHAR(50) DEFAULT 'MEDIUM', -- 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
    estimated_resolution_hours INT DEFAULT 24,
    is_active BOOLEAN DEFAULT TRUE
);

-- 3. RESPONSIBLE TEAMS & ROUTING RULES
CREATE TABLE responsible_teams (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    contact_email VARCHAR(255),
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE(college_id, code)
);

CREATE TABLE routing_rules (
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
CREATE TABLE users (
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
CREATE TABLE problems (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_id VARCHAR(50) UNIQUE NOT NULL, -- e.g. CF-2026-000001
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    asset_id UUID REFERENCES assets(id) ON DELETE SET NULL, -- Affected computer or equipment (if applicable)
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
    
    -- Reporter Confirmation Details
    confirmation_feedback TEXT,
    confirmed_at TIMESTAMPTZ,
    reopened_count INT DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for speedy lookups
CREATE INDEX idx_problems_ticket_id ON problems(ticket_id);
CREATE INDEX idx_problems_status ON problems(status);
CREATE INDEX idx_problems_reporter ON problems(reporter_id);
CREATE INDEX idx_problems_location ON problems(location_id);
CREATE INDEX idx_problems_team ON problems(responsible_team_id);

-- 6. PROBLEM STATUS HISTORY (AUDIT TRAIL)
CREATE TABLE problem_status_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    problem_id UUID NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
    previous_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    changed_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. PROBLEM COMMENTS
CREATE TABLE problem_comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    problem_id UUID NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    comment TEXT NOT NULL,
    is_internal_only BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. AUDIT LOGS
CREATE TABLE audit_logs (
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

-- 9. NOTIFICATIONS
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    problem_id UUID REFERENCES problems(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    notification_type VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
