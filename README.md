# CAMPUSFIX AI — MAMCET IT DEPARTMENT
### Institutional Problem Reporting & Resolution Management System
**M.A.M. College of Engineering & Technology (MAMCET)**  
*Department of Information Technology — Phase 1 Pilot*

> *“Science is about knowing, Engineering is about doing”*

---

## 🏛️ Project Overview

**CampusFix AI** is an institutional digital campus service custom-engineered for the **Department of Information Technology** at **M.A.M. College of Engineering & Technology (MAMCET)**.

The application follows an **85% MAMCET Institutional Identity / 15% CampusFix AI Service Identity** ratio, presenting as an official college facility service rather than a generic SaaS product.

---

## 🚀 Key Architectural Highlights

1. **Official Institutional Identity (85%)**:
   - Primary Brand Asset: Official MAMCET Crest Logo (`/images/mamcet-logo.png`).
   - Official Campus Photography: Authentic building entrance and reflection pool photography (`/images/mamcet-campus-reflection.png` and `/images/mamcet-campus-entrance.png`). Zero stock/AI photos.
   - Color Palette: Deep MAMCET Navy (`#0B1B3D`), MAMCET Crimson Red (`#A6192E`), and crisp academic neutrals.
   - Opening Animation: 1.8-second sequence (*Logo &rarr; MAMCET &rarr; Dept of IT &rarr; Homepage*).

2. **Mandatory Domain Security**:
   - Only emails ending in `@mamcet.com` are permitted (validated both client-side and server-side at `/api/auth/validate-domain`).
   - Public email providers (`@gmail.com`, `@outlook.com`, `@yahoo.com`) are strictly rejected.
   - Independent user roles: `Student`, `Faculty`, `IT Admin`, `Responsible Staff`, `Technician`, `Super Admin`.

3. **Database-Driven Location & Category Mapping**:
   - Location Hierarchy: `College` &rarr; `Building` &rarr; `Floor` &rarr; `Area` &rarr; `Location`.
   - Phase 1 IT Building Coverage:
     - **Ground Floor**: Labs 1–3, Handwash Area, Boys Restroom, Staircase / Common Area.
     - **First Floor**: Classrooms 1–3, Staff Room, HOD Room, Drinking Water Point, Handwash Area, Girls Restroom, Staircase / Common Area.
   - Categories are strictly mapped to location types (e.g. Lab displays Computer/Network/Electrical, Restroom displays Plumbing/Hygiene).

4. **Intelligent Triage & Routing**:
   - Principle: **Problem Department $\neq$ Responsible Department**.
   - Example: IT Lab water seepage routes to **Maintenance & Plumbing Team**, not the IT lab staff. Computer issues route to **IT Technical Support**.
   - Hybrid triage: Rule engine + AI classification + Admin override.

5. **Non-Negotiable Business Rule: Reporter Confirmation**:
   - A complaint is **NOT** closed when marked resolved by staff.
   - When staff marks an issue resolved with notes/proof, status becomes `AWAITING REPORTER CONFIRMATION`.
   - **Only the original reporter** can verify the fix:
     - `[ I'M SATISFIED ]` &rarr; Status becomes `CLOSED` (Reporter Confirmation = `CONFIRMED`).
     - `[ STILL NOT RESOLVED ]` &rarr; Status becomes `REOPENED` with reporter feedback for administrative re-review.
   - Neither Admins nor Technicians can bypass reporter verification.

6. **Relational Database Architecture**:
   - Complete PostgreSQL / Supabase SQL schema provided in `supabase/schema.sql`.

---

## 🛠️ Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Database**: PostgreSQL / Supabase Schema (`supabase/schema.sql`)
- **Backend API Routes**: Server-side domain validation and reporter confirmation enforcement

---

## 📦 Getting Started

### Prerequisites
- Node.js 18+ (tested on Node v24)
- npm or pnpm

### Installation
```bash
git clone https://github.com/kavisri005/CampusFix.git
cd CampusFix
npm install
```

### Running Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Evaluator Demo Personas (@mamcet.com)

The application includes a 1-click persona switcher in the header for instant evaluation:
- `student.demo@mamcet.com` (Student)
- `faculty.demo@mamcet.com` (Faculty Member)
- `itadmin@mamcet.com` (IT Department Administrator)
- `technician.demo@mamcet.com` (Lab Hardware/Network Technician)
- `maintenance.staff@mamcet.com` (Facilities Maintenance / Plumbing Staff)
- `superadmin@mamcet.com` (Super Admin)

---

## 📂 Project Directory Structure

```text
├── public/
│   └── images/
│       ├── mamcet-logo.png               # Official MAMCET Crest Logo
│       ├── mamcet-campus-reflection.png  # Authentic College Photo (Hero)
│       └── mamcet-campus-entrance.png    # Authentic Portico Photo
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/validate-domain/     # Server-side @mamcet.com enforcement
│   │   │   └── tickets/confirm/          # Server-side reporter confirmation check
│   │   ├── dashboard/
│   │   │   ├── page.tsx                  # Student/Faculty Dashboard
│   │   │   ├── admin/page.tsx            # Admin Control Center (KPIs, dispatch, audit)
│   │   │   └── staff/page.tsx            # Staff & Technician Workspace
│   │   ├── login/page.tsx                # Institutional Authentication Portal
│   │   ├── report/page.tsx               # 5-step Mobile-First Reporting Wizard
│   │   ├── tickets/[id]/page.tsx         # Ticket detail & Reporter Confirmation UI
│   │   ├── track/page.tsx                # Ticket Search & Tracking Portal
│   │   ├── layout.tsx                    # Root layout & MAMCET metadata
│   │   └── page.tsx                      # Public MAMCET IT Department Homepage
│   ├── components/
│   │   ├── common/                       # Header, Footer, IntroAnimation
│   │   ├── home/                         # HeroSection, Facilities, HowItWorks, etc.
│   │   └── ui/                           # StatusBadge, SeverityBadge
│   ├── lib/
│   │   ├── ai.ts                         # Hybrid triage & routing engine
│   │   ├── auth.ts                       # RBAC & @mamcet.com domain validator
│   │   ├── constants.ts                  # MAMCET constants & seed data
│   │   └── db.ts                         # Relational service & analytics calculator
│   └── types/
│       └── index.ts                      # Core TypeScript definitions & enums
└── supabase/
    └── schema.sql                        # Production PostgreSQL / Supabase Schema
```

---

## 📄 License & Attribution

Official software developed for **M.A.M. College of Engineering & Technology (MAMCET)**, Trichy.  
All brand assets, crest logo, and campus photographs are property of MAMCET.
