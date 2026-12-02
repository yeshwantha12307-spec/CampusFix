# CampusFix AI — Verification & Walkthrough Checklist

**Team:** Team FLOW MAKERS (SIH ID: 187217) • **Role:** Lead Full Stack Developer (Team Project)  
**Repository:** https://github.com/yeshwantha12307-spec/CampusFix

Use this checklist before walkthroughs or deployments to verify role workflows, responsive layouts, and UI states.

---

## 1. Pre-Demo Environment Verification

- [ ] Confirm Node/build health locally:
  - `npx tsc --noEmit` completes with zero TypeScript errors.
  - `npm run build` succeeds cleanly.
- [ ] Decide which mode you are presenting:
  - **Live Supabase Mode:** Verify `.env.local` has valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, email confirmation / test accounts exist in Supabase Auth + `public.users`, and storage bucket `ticket-attachments` has migrations `001`–`005` applied.
  - **Local Demo Showcase Mode:** Remove or clear Supabase env vars when presenting offline without a backend so the local persona switcher and Story Guide remain available.
- [ ] Prepare 1–2 clear test photos (e.g., broken switch/network cable for **Before** evidence, repaired view for **After** proof) or confirm laptop/phone camera permission works.

---

## 2. Core User Journeys (Walkthrough Script)

### Scenario A — Student Submission, AI Routing & Duplicate Check
1. Open landing page (`/`), review overview, and click **Sign In** (or select **Student** in local demo mode).
2. Navigate to **Report Issue**.
3. Test validation by attempting submit with empty fields -> verify validation notice appears without stuck spinner.
4. Select **Building / Floor / Room** (or scan a room QR plaque in **Campus Locations** format).
5. Capture a live camera photo or upload an image evidence file.
6. Enter title & description (e.g., IT lab switch connectivity fault) and submit:
   - [ ] AI analyzer completes and renders category, priority, routing rationale, and assigned responsible team/staff.
   - [ ] Ticket appears in **Student Dashboard** and **Admin Complaints** list.
7. Optionally start a second similar report in the same room to demonstrate the **Duplicate Issue Detection** banner (`Join Existing Issue` vs `Create Separate Ticket Instead`).

### Scenario B — Department Triage & Full Staff Workflow
1. Switch/log in as **Responsible Staff / Technician** (or **Coordinator / HOD**) and open **Department Triage**.
2. Locate the newly created ticket:
   - [ ] Click **Accept Work Order** -> status updates to **Accepted** (`Work Accepted` on Timeline).
   - [ ] Click **Start Work (Photo)** -> attach optional pre-repair photo/note -> click **Commence Work** -> status updates to **In Progress**.
   - [ ] Click **Complete Work & Upload Evidence** -> try submitting without after-photo to verify inline validation warning -> attach post-repair photo + summary -> submit -> status transitions to **Work Completed** (awaiting reporter verification).
3. Add a diagnostic log note (toggle **Internal Staff Note** to demonstrate staff-only visibility vs student view).

### Scenario C — Student Verification & Reopen Loop
1. Return to the **Student** view and open **Complaint Details** for the completed ticket.
2. Verify:
   - [ ] **Side-by-Side Before & After Evidence** images render properly.
   - [ ] **Resolution Progress Timeline** shows completed progress stages (`Submitted` through `Completed`).
   - [ ] Internal staff-only notes remain hidden from the student view.
3. Click either:
   - **Yes, Problem Fixed** -> confirm ticket closes cleanly as **Resolved** (`Student Confirmed` stage active).
   - *(Optional Reopen Test)* **No, Still Not Fixed** -> provide reason -> confirm status changes to **Reopened** and returns to department triage.

### Scenario D — Coordinator / Admin Governance & Reassignment
1. Switch/log in as **IT Admin / Coordinator** and open **Admin Dashboard** / **Campus Tickets**.
2. Demonstrate:
   - [ ] **Campus Tickets** multi-filter search (Search + Status / Priority / Category / Department dropdowns).
   - [ ] **Priority Override** modal in Complaint Details (test justification validation and observe priority/audit update).
   - [ ] **Cross-Dept Routing** tab: edit/save a routing rule in `RoutingRulesManager`, and inspect **Reassignment Approvals** (`Pending` / `Approved` / `Rejected`).
   - [ ] **Campus Locations & QR** view: add/inspect a room location and preview/print a physical Door QR Plaque.
   - [ ] **E-Waste Prediction Hub** & **Accountability Audit Trail** viewer.

### Scenario E — Super Admin Tenant Onboarding (If Demonstrated)
1. Log in as **Super Admin** (`superadmin-dashboard` in demo mode).
2. Test form validation and onboarding workflow on **Register New Campus Tenant** and toggle tenant operational status cleanly.

---

## 3. UI & Responsive Sanity Checks

- [ ] Desktop (`1280px+`): Sidebar navigation, 7-stage desktop progress stepper, multi-column KPIs, and full complaint table render with no horizontal page overflow.
- [ ] Tablet & Mobile (`375px`–`768px`):
  - [ ] Fixed bottom mobile bar and hamburger drawer navigate cleanly without overlapping content.
  - [ ] Compact mobile stage strip displays inside `TimelineView` cleanly.
  - [ ] Complaint Details note input stacks (`flex-col sm:flex-row`) without clipped Submit button.
  - [ ] Modals (`Start Work`, `Complete Work`, `Priority Override`, `Add Location`) scroll/fit inside small viewports cleanly with visible inline error banners.

---

## 4. Items Requiring Live Supabase Manual Verification

When connected to your live Supabase instance (not covered by static typecheck/build alone), verify these items in browser DevTools & Network tab:

- [ ] Sign up / sign in with verified email and test password reset redirect.
- [ ] Upload real image evidence to private bucket `ticket-attachments` and confirm signed URL renders after refresh.
- [ ] Execute full live RPC chain: `submit_campus_problem` → `assign_campus_problem` → `staff_transition_problem` (`ACCEPTED` → `IN_PROGRESS` → `RESOLVED_BY_STAFF`) → `reporter_confirm_problem` (both Confirm and Reopen).
- [ ] Verify cross-user isolation: log in as another student and confirm RLS blocks access to another user's private ticket / attachments and hides internal staff notes.
- [ ] Note on session-backed vs local actions: Confirm which Admin governance actions (e.g., SLA rule changes / Priority overrides / Tenant writes) execute RPC persistence vs UI state depending on configured Supabase functions.

---

## 5. Screenshot Capture Checklist

- [ ] Landing Page hero & capabilities section
- [ ] Report Issue screen with live/uploaded evidence & AI analysis card
- [ ] Student Dashboard (active complaints list + filter pills)
- [ ] Complaint Details with side-by-side Before/After evidence comparison & 7-stage Timeline
- [ ] Department Triage board (`DepartmentDashboard`) with Start/Complete Work modal
- [ ] Admin Governance Dashboard (KPIs, Campus Problem Map, Routing Rules & Approvals)
- [ ] Campus Location Door QR Plaque preview modal
- [ ] Mobile responsive viewport capture (Student Dashboard + Complaint Details)
