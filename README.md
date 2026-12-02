# CampusFix AI

Campus issue reporting, responsibility-based routing, maintenance workflow tracking, and verification web application built for **M.A.M. College of Engineering and Technology (MAMCET)** and multi-campus institutional setups.

---

## Project & Team Attribution

- **Project Scope:** Collaborative team project (not a solo project)
- **Team:** **Team FLOW MAKERS** (**SIH ID: 187217**)
- **Role:** **Lead Full Stack Developer**
- **Repository:** https://github.com/yeshwantha12307-spec/CampusFix
- **Live URL:** Not configured in this repository (`http://localhost:5173` when run locally; replace with deployed hosting URL once published)

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Tailwind CSS, Vite (React SPA architecture), Framer Motion, Recharts, Lucide Icons
- **Backend & Database:** Supabase PostgreSQL, Row-Level Security (RLS), `SECURITY DEFINER` Workflow RPCs
- **Authentication & Storage:** Supabase Auth and Private Storage Bucket (`ticket-attachments`) with signed URL access

---

## Core Capabilities

- **Issue Reporting:** Structured form supporting live camera capture, compressed image uploads, room QR plaque selection (`CF:<TENANT>:<CODE>`), and location-aware duplicate checks.
- **Automated Classification & Routing:** Maps reported issues to category, priority/severity, SLA window, responsible team, and department rules (`Reporter Department` separated from `Responsible Team`).
- **Enforced Workflow Transitions:** Manages complaints across `Submitted` → `AI Analyzed` → `Assigned` → `Accepted` → `In Progress` → `Work Completed` / `Student Verification` → `Resolved` (and `Reopened` / `Escalated` / `Rejected`).
- **Evidence & Reporter Verification:** Records pre-repair and post-repair evidence photos so students or reporters confirm whether the issue is resolved before final closure.
- **Department & Admin Operations:** Provides role-scoped dashboards for technicians/staff, coordinators/HODs, IT/college admins, and super admins—including reassignment approvals, priority overrides with reasons, SLA tracking, location/QR management, e-waste asset tracking, CSV export, and audit trails.

---

## Role Workflows

1. **Student / Faculty (`STUDENT`):** Report campus issues with photo/QR location, track complaint status on the timeline, confirm fixes (`Resolved`), or reopen unresolved tickets (`Reopened`).
2. **Responsible Staff / Technician (`RESPONSIBLE_STAFF` / `TECHNICIAN`):** View assigned/team work orders, accept complaints (`Accepted`), start repair work (`In Progress`), upload post-repair verification proof (`Work Completed`), or request department reassignment.
3. **Coordinator / HOD & IT Admin (`COORDINATOR` / `HOD` / `IT_ADMIN`):** Manage department triage, assign/reassign work orders, approve cross-department transfers, maintain routing/SLA rules and campus locations, and inspect audit logs.
4. **Super Admin (`SUPER_ADMIN`):** Register and manage multiple institutional tenants and campus statuses.

---

## Project Structure

```text
├── docs/
│   ├── ARCHITECTURE.md           # Frontend, RBAC, Supabase RLS & RPC architecture
│   └── DEMO_CHECKLIST.md         # Role journeys & verification checklist
├── src/
│   ├── components/               # Navigation, analytics charts, admin modals, complaint views
│   ├── context/                  # AuthContext (session/role state) & AppContext (domain sync)
│   ├── data/                     # Local development seed datasets & MAMCET IT staff directory
│   ├── lib/                      # Supabase client, RBAC permissions matrix, health helpers
│   ├── pages/                    # Role dashboards, report flow, complaint details, login, profile
│   ├── services/
│   │   ├── ai/                   # Complaint classifier, duplicate detector, priority & routing helpers
│   │   ├── ewaste/               # Asset/e-waste calculation helpers
│   │   ├── routing/              # Department resolver, escalation & routing rules evaluator
│   │   └── supabase/             # Typed auth, complaint, storage, audit & admin service wrappers
│   └── types/                    # Domain and Supabase schema TypeScript interfaces
├── supabase/
│   ├── audit/                    # Read-only schema audit SQL queries
│   └── migrations/               # PostgreSQL schema, RLS, storage policies & workflow RPC migrations
└── CAMPUSFIX_OPERATIONS_MANUAL.md
```

---

## Local Setup & Commands

### Prerequisites
- Node.js 18+ and npm
- Optional (for authenticated database mode): Supabase project URL and anon public key

### Install & Configure
```bash
npm install
```

To run in **Supabase Authenticated Mode**, copy `.env.example` to `.env.local` and configure:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key
```

> **Mode Behavior:**
> - When valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are present, logins, reads, writes, workflow RPC transitions, and signed storage uploads run against Supabase PostgreSQL + RLS with no `localStorage` fallback.
> - When Supabase variables are omitted, the application runs with local in-memory seed data and a local role switcher for offline testing.

### Run & Build
```bash
# Development server (http://localhost:5173)
npm run dev

# TypeScript type-checking
npx tsc --noEmit

# Production bundle build
npm run build

# Local production preview
npm run preview
```

---

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Verification & Walkthrough Checklist](docs/DEMO_CHECKLIST.md)
- [Operations Manual](CAMPUSFIX_OPERATIONS_MANUAL.md)
