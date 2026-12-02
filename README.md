# CampusFix AI — MAMCET IT Department

Institutional campus issue reporting, department routing, and verified resolution system built for **M.A.M. College of Engineering & Technology (MAMCET) — Department of Information Technology**.

> *“Science is about knowing, Engineering is about doing”*

---

## Project Attribution & Links

- **Team Project:** Collaborative project built with **Team FLOW MAKERS** (**SIH ID: 187217**) — **Lead Full Stack Developer** (not a solo project)
- **Live Site:** https://campus-fix-woad.vercel.app/
- **Repository:** https://github.com/yeshwantha12307-spec/CampusFix

---

## Tech Stack

- **Framework:** Next.js 16 (App Router) & React 19
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4 (MAMCET Navy `#0B1B3D` & Crimson `#A6192E`)
- **Icons:** Lucide React
- **Database Schema:** PostgreSQL / Supabase (`supabase/schema.sql`)

---

## Core Architecture & Features

1. **Compact Header & Slide-Out Sidebar Navigation:**
   - Single-row `h-14` frosted header (`MAMCET • CampusFix` lockup, side navigation toggle button, `Report` action, and `Sign In` / account menu).
   - Smooth slide-out left navigation drawer (`Home`, `IT Department`, `Facilities`, `How It Works`, `Track Report`, plus role-gated portal routes) with frosted backdrop overlay, `Escape` key closing, and zero horizontal overflow on mobile.
2. **Institutional Domain Security (`@mamcet.com`):**
   - Registration and sign-in validate official `@mamcet.com` email addresses client-side and via server API routes (`/api/auth/validate-domain`, `/api/auth/register`, `/api/auth/login`).
   - Supports role-based dashboards for `STUDENT`, `FACULTY`, `RESPONSIBLE_STAFF`, `TECHNICIAN`, `IT_ADMIN`, and `SUPER_ADMIN`.
3. **Structured Location & Category Triage:**
   - Location hierarchy covering the IT Block (`Ground Floor`: Labs 1–3, Handwash Area, Boys Restroom, Staircase; `First Floor`: Classrooms 1–3, Staff Room, HOD Room, Drinking Water Point, Handwash Area, Girls Restroom, Staircase).
   - Routing follows `Problem Department ≠ Responsible Department` rules so infrastructure issues dispatch to the responsible technical or maintenance team.
4. **Reporter Confirmation Workflow:**
   - Tickets transition through `SUBMITTED` → `IN_PROGRESS` → `AWAITING_CONFIRMATION` → `CLOSED` (or `REOPENED` with feedback).
   - Only the original reporter can confirm final issue closure (`/api/tickets/confirm`).

---

## Project Directory Structure

```text
├── public/
│   └── images/
│       ├── mamcet-logo.png               # Official MAMCET Crest Logo
│       ├── mamcet-campus-reflection.png  # MAMCET Campus Photograph
│       └── mamcet-campus-entrance.png    # MAMCET Entrance Photograph
├── src/
│   ├── app/
│   │   ├── api/                          # Auth, storage, ticket & admin API routes
│   │   ├── dashboard/                    # Student/Faculty, Staff & Admin dashboards
│   │   ├── login/page.tsx                # @mamcet.com Institutional Auth Portal
│   │   ├── report/page.tsx               # Multi-step Problem Reporting Wizard
│   │   ├── tickets/[id]/page.tsx         # Ticket Detail & Reporter Confirmation UI
│   │   ├── track/page.tsx                # Ticket Search & Tracking Portal
│   │   ├── globals.css                   # MAMCET Navy & Crimson styling tokens
│   │   ├── layout.tsx                    # Root layout & MAMCET metadata
│   │   └── page.tsx                      # MAMCET IT Department Homepage
│   ├── components/
│   │   ├── common/                       # Compact Header + Slide-Out Drawer, Footer, Intro
│   │   ├── home/                         # Hero, Department, Facilities & Workflow sections
│   │   └── ui/                           # StatusBadge, SeverityBadge
│   ├── lib/                              # Triage rules, RBAC helpers, DB & session utilities
│   └── types/                            # Core TypeScript domain models
└── supabase/
    └── schema.sql                        # PostgreSQL / Supabase relational schema
```

---

## Local Setup & Verification

### Prerequisites
- Node.js 18+ and npm

### Install & Run
```bash
git clone https://github.com/yeshwantha12307-spec/CampusFix.git
cd CampusFix
npm install
npm run dev
```

Open http://localhost:3000 in your browser.

### Type Check & Production Build
```bash
npx tsc --noEmit
npm run build
```

---

## Attribution

Developed with **Team FLOW MAKERS (SIH ID: 187217)** for **M.A.M. College of Engineering & Technology (MAMCET)**, Tiruchirappalli. Institutional crest and campus photographs belong to MAMCET.
