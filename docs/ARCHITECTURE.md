# CampusFix AI — System Architecture

**Project:** CampusFix AI — Campus Issue Reporting, Routing & Verification Platform  
**Team:** Team FLOW MAKERS (SIH ID: 187217) • **Role:** Lead Full Stack Developer (Team Project)  
**Repository:** https://github.com/yeshwantha12307-spec/CampusFix

---

## 1. High-Level Overview

CampusFix AI follows a client-side Single Page Application (SPA) architecture powered by React, TypeScript, Vite, and Tailwind CSS, backed in authenticated mode by Supabase PostgreSQL, Row-Level Security (RLS), `SECURITY DEFINER` PostgreSQL RPCs, and private Supabase Storage.

```text
+-------------------------------------------------------------------+
|                     React + TypeScript SPA                        |
|  Pages & Modals <---> AppContext & AuthContext <---> Permissions  |
+------------------------------+------------------------------------+
                               |
          +--------------------+--------------------+
          |                                         |
          v                                         v
+------------------------+            +-----------------------------+
| Client Domain Engines  |            | Supabase Integration Layer  |
| - AI ComplaintAnalyzer |            | - authService.ts            |
| - Priority & Routing   |            | - complaintService.ts       |
| - Duplicate Detector   |            | - adminService.ts           |
| - E-Waste Prediction   |            | - storageService.ts         |
+------------------------+            | - audit/notification/ref    |
                                      +--------------+--------------+
                                                     |
                                                     v
                                      +-----------------------------+
                                      | Supabase Backend            |
                                      | - Supabase Auth (JWT)       |
                                      | - PostgreSQL + RLS + Triggers|
                                      | - Hardened Workflow RPCs    |
                                      | - Private Storage Bucket    |
                                      |   (`ticket-attachments`)    |
                                      +-----------------------------+
```

---

## 2. Frontend Architecture

### Context & Session Separation
- **`src/context/AuthContext.tsx`:** Manages Supabase Auth sessions, password recovery links, sign-up/email verification status, user profile hydration from `public.users`, and canonical role normalization (`STUDENT`, `RESPONSIBLE_STAFF`, `TECHNICIAN`, `COORDINATOR`, `HOD`, `IT_ADMIN`, `SUPER_ADMIN`).
- **`src/context/AppContext.tsx`:** Coordinates application domain state (complaints, reference catalogs, notifications, audit logs, SLA/routing rules, reassignment requests, tenants). When `isSupabaseMode` is enabled, it executes remote reads and writes exclusively against Supabase without falling back to `localStorage` mock mutations.

### Client-Side RBAC & Route Gating
- **`src/lib/permissions.ts`:** Defines `CanonicalRole`, `AppPermission`, `hasPermission()`, `canAccessView()`, `getDefaultDashboardForRole()`, and `canTransitionStatus()`.
- **`src/App.tsx` & `src/components/common/Sidebar.tsx`:** Enforces view-level access checks before rendering dashboards, admin tools, and complaint management controls. Database-side RLS and RPC authorization remain the authoritative security boundary.

### AI & Deterministic Routing Engines
- **`src/services/ai/` (`complaintAnalyzer.ts`, `duplicateDetector.ts`, `imageAnalyzer.ts`, `priorityEngine.ts`, `routingEngine.ts`):** Classifies complaint text/location/attachments, scans for nearby duplicate active issues, computes recommended priority and SLA targets, and produces explainable routing summaries.
- **`src/services/routing/`:** Resolves institutional departments, MAMCET IT staff responsibilities, escalation paths, and configured routing rules.
- **`src/services/ewaste/`:** Computes asset health predictions and e-waste replacement insights for campus infrastructure planning.

---

## 3. Backend & Database Architecture (Supabase / PostgreSQL)

### Core Tables (`supabase/migrations/004_security_hardening.sql`)
- **Multi-Tenancy & Organization:** `colleges`, `departments`, `buildings`, `floors`, `locations`, `assets`
- **Identity & Ownership:** `users`, `responsible_teams`
- **Issue Classification & Routing:** `problem_categories`, `problem_types`, `location_category_mappings`, `routing_rules`
- **Complaint Lifecycle & Audit:** `problems`, `problem_assignments`, `problem_status_history`, `problem_comments`, `attachments`, `reporter_confirmations`, `notifications`, `audit_logs`

### Authorization Model: RLS + Triggers + Workflow RPCs
Privileged workflow transitions and ownership-sensitive operations do not rely on raw table updates from the browser. Instead, migrations `004_security_hardening.sql` and `005_workflow_rpcs.sql` combine:

1. **Helper Security Context Functions (`public.auth_*`):** Derive the authenticated user's ID, role, college scope, department scope, and responsible team scope safely.
2. **Write-Protection Triggers (`tg_guard_*`):** Protect privileged columns on `public.users`, `public.problems`, and `public.notifications` against unauthorized client-side modification.
3. **Controlled `SECURITY DEFINER` Workflow RPCs:**
   - `submit_campus_problem`: Validates location/category/team context and opens a complaint transactionally with initial status history and audit records.
   - `assign_campus_problem`: Enforces coordinator/HOD/admin authority and handles safe assignment or reassignment (`ACCEPTED`/`IN_PROGRESS` reset rules and protection against reassigning resolved/awaiting-confirmation tickets).
   - `staff_transition_problem`: Enforces assignee ownership (`assigned_staff_id`) and team/coordinator/admin authority across `ACCEPTED`, `IN_PROGRESS`, and `RESOLVED_BY_STAFF` transitions, including after-photo proof validation.
   - `reporter_confirm_problem`: Allows only the original reporter to confirm resolution (`confirmed_at = NOW()`) or reopen (`confirmed_at = NULL`, status reset cleanly).
   - `add_campus_comment`: Records public student/staff comments or staff-only internal diagnostic notes with role checks.
   - `register_problem_attachment`: Validates problem visibility and storage object ownership before registering uploaded file metadata in `public.attachments`.
   - `admin_update_user_account`: Scopes user role/department/activation updates strictly to authorized administrators.

### Storage Security (`ticket-attachments`)
- Attachments are stored in the private `ticket-attachments` Supabase Storage bucket and retrieved via short-lived signed URLs (`src/services/supabase/storageService.ts`).
- `storage.objects` RLS policies verify upload, download, and deletion access against object ownership (`owner_id` text / `owner` UUID fallback) and scoped problem visibility.

---

## 4. Key Complaint Lifecycle Flow

```text
[Student Reports Problem]
   |  (Camera/File -> Storage `ticket-attachments` + QR Location + Duplicate Check)
   v
[Submitted / AI Analyzed & Assigned]  ---> `submit_campus_problem` + `register_problem_attachment`
   |
   |  (Coordinator/Admin assigns or reassigns -> `assign_campus_problem`)
   v
[Assigned] ---> [Staff Accepts] (`Accepted`) ---> [On-Site Start Work] (`In Progress`)
                                                         |
                                                         | (`staff_transition_problem` + Before/After Proof)
                                                         v
                                          [Work Completed / Awaiting Confirmation]
                                            |                                  |
                         (Reporter Confirms)|                                  | (Reporter Reopens)
                                            v                                  v
                                       [Resolved]                         [Reopened]
                                  (`confirmed_at = NOW()`)           (`confirmed_at = NULL`)
```

---

## 5. Related References

- [Project README](../README.md)
- [Demo & Presentation Checklist](DEMO_CHECKLIST.md)
- [Operations Manual](../CAMPUSFIX_OPERATIONS_MANUAL.md)
