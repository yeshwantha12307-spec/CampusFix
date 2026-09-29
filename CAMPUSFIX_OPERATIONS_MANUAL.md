# CampusFix AI — Platform Verification & Operations Manual

> **Tagline:** *"Report. Route. Resolve."*  
> **Application URL:** [http://localhost:5173/](http://localhost:5173/)  
> **Status:** Production Build Passing (`tsc && vite build` clean, 0 errors)  
> **Dev Server:** Active on Port 5173

---

## 1. System Architecture Overview

```mermaid
graph TD
    A[Student / Faculty Report] -->|Real Camera + QR / GPS Location| B(Multi-Step AI Diagnostic Engine)
    B -->|NLP & Vision Analysis| C{Duplicate Detection}
    C -->|Existing Match Found| D[Community Counter: Add Me / Merge Ticket]
    C -->|New Issue| E[Generate Ticket CF-2026-XXXXXX]
    E -->|Smart Priority & SLA Calculation| F[Dynamic Department Routing]
    F -->|BroadcastChannel Real-Time Sync| G[Department Work Queue / Admin Desk]
    G -->|Accept & Start Work| H[Before Evidence Photo Upload]
    H -->|Fix Completed| I[After Evidence Photo Upload]
    I -->|Verification Notice| J[Student Verification Modal]
    J -->|Fixed: 1-5 Star Rating| K[Resolved + Analytics Updated]
    J -->|Not Fixed: Reopened| L[Reopened + Re-escalated to Coordinator]
```

---

## 2. Six Real User Roles & Demo Credentials

| Role | Name | Email / ID | Default Portal | Key Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Student** | Alex Rivera | `student@campusfix.ai`<br>`CF-2023-CS-041` | Student Portal | Report issue, live camera capture, select QR location, track complaints, verify fix or reopen with evidence |
| **Faculty** | Prof. Jonathan Edwards | `faculty@campusfix.ai`<br>`FAC-2019-CSE-012` | Faculty Portal | Report classroom/lab faults, track own tickets, view department infrastructure issues |
| **Maintenance Staff** | David Miller | `staff@campusfix.ai`<br>`MNT-2021-ELEC-05` | Work Queue (Mobile-First) | Mobile work orders, accept job, upload Before photo, complete work with mandatory After photo, internal notes |
| **Dept Coordinator** | Dr. Kevin Zhang | `coordinator@campusfix.ai`<br>`COORD-2018-ENG-03` | Department Triage | Triage department tickets, assign technicians, override priority with reason, monitor SLA breaches |
| **Campus Admin** | Dr. Sarah Vance | `admin@campusfix.ai`<br>`ADM-2015-EXEC-01` | Operations Command | Campus-wide map, 8 operational KPIs, declare campus incidents, export CSV reports, view audit logs |
| **Super Admin** | Dr. Robert Sterling | `superadmin@campusfix.ai`<br>`UNIV-CHANCELLOR-01` | Executive Governance | Master configuration, live SLA rules editor, department routing rules, RBAC verification matrix |

> **One-Click Role Switching:** You can instantly switch between all 6 roles at any time using the **Role Bar** in the top navigation header or via the **Demo Login** page.

---

## 3. Real-World Operating Workflows

### A. Reporting with Real Camera & Structured Location
1. Click **"Report a Problem"** in the top navigation.
2. Click **"Scan QR Plaque"** to simulate scanning classroom door plaques (e.g. `IT Block - 2nd Floor - Room 204`) or use **"Detect GPS"** for geo-coordinates.
3. Click **"Capture Real-Time Photo"** to open device camera via `navigator.mediaDevices.getUserMedia()`, supporting camera switching, capture, retake, and client-side JPEG compression.
4. Add up to **4 evidence photos** with custom caption labels (*"Overview"*, *"Wiring detail"*, etc.).

### B. AI Diagnostic & Duplicate Detection
1. As you type, the duplicate detector scans for active tickets in the same room/floor. If multiple students report the same issue, CampusFix warns:
   > *"Possible existing issue found: CF-1042 — Wi-Fi Access Point Failure"*
   > Options: `[Add Me to Existing Issue]` or `[Create New Complaint]`.
2. When submitting, a multi-step neural scanner analyzes category, sub-category, smart priority (Critical, High, Medium, Low), calculated urgency, and routes directly to the responsible maintenance division.

### C. Multi-Tab Real-Time Cross-Sync Demo (Section 36 Acceptance Test)
Open three separate browser tabs to experience the instantaneous zero-refresh synchronization:

1. **Tab 1 (Student):** Log in as Alex Rivera. Submit a complaint for *"Water leakage dripping near server rack in IT Block Room 204"*.
2. **Tab 2 (Admin):** Log in as Dr. Sarah Vance. Observe the KPI counters update immediately (`+1 Active Issue`), emergency hazard banner triggers, and ticket appears in real time.
3. **Tab 3 (Staff):** Log in as David Miller. The new assignment appears instantly in the queue.
   - Click `Accept Work`.
   - Click `Start Work` and attach a **Before Photo**.
   - Click `Mark Completed` and attach an **After Photo** showing the fixed equipment.
4. **Back to Tab 1 (Student):** The ticket changes to **"Awaiting Verification"**. The student is prompted:
   - Click `[ Yes, Problem Fixed ]` and provide a 1–5 star rating.
   - The ticket transitions to **Resolved**.
   - If the student clicks `[ No, Still Not Fixed ]`, the ticket transitions to **Reopened** and re-alerts the department coordinator.

### D. Governance, Problem Map & Institutional Auditing
- **Campus Problem Map:** 12 campus building blocks with real-time hazard badges, clickable building inspection drawer, and AI hotspot insights.
- **Campus Incidents:** Group multiple duplicate complaints into a declared campus incident (e.g., *"IT Block Network Outage"* affecting 137 students).
- **Master Configuration & SLA Matrix:** Live editor in Admin Dashboard to modify resolution time targets (Critical 2h, High 8h, Medium 24h, Low 72h) with instant state update.
- **Accountability Audit Trail:** Searchable, immutable event log tracking every action with actor, timestamp, previous value, new value, and justification.
- **Reporting & CSV Export:** Export filtered operational complaints with resolution time and SLA metrics directly to spreadsheet format.
