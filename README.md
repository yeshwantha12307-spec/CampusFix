# CAMPUSFIX AI — Intelligent Campus Problem Management System

**CampusFix AI** is an intelligent college campus facility complaint and work order management platform. It leverages a deterministic natural language processing rules engine to automatically analyze, categorize, prioritize, assess hazard severity, and dispatch student and faculty complaints to the appropriate university department in real-time.

---

## 🚀 Key Features

1. **Real-Time Camera & Live Photo Capture**
   - Direct integration with browser `navigator.mediaDevices.getUserMedia()` API.
   - Works across laptop webcams, desktop webcams, and mobile front/rear cameras (`facingMode: "environment"`).
   - Live stream preview, camera switching, shutter frame capture via canvas, and retake/replace controls.
   - Automatic offscreen canvas JPEG compression keeps storage lightweight (~80-120 KB per photo).
   - Graceful permission denial and fallback to local file upload.

2. **Multimodal AI Image + Text Analysis**
   - Fuses **complaint description**, **captured photo evidence**, and **location**.
   - Verified visual evidence increases classification confidence (up to 98%) and validates severity scoring.
   - Detects specific defect types (e.g. *Damaged / non-functional ceiling fan*, *Active water pipe leakage*, *Network access point outage*).
   - Full evidence photo review in Complaint Details, Department Staff Queue, and Admin Management with high-resolution lightbox view.

3. **Complete Lifecycle Tracking & Verification**
   - Chronological visual timeline tracking every operational stage:
     *Complaint Submitted → AI Analysis Completed → Assigned to Department → Staff Accepted → Work in Progress → Resolved → Student Confirmation*.
   - Audit trail with timestamps and actor credentials.

4. **Three Specialized Portals in One Unified App**
   - **Student Portal**: Rapid reporting with live camera capture or file upload, status dashboards, real-time notifications, personal ticket history, and resolution verification.
   - **Department Staff Portal**: Active department work queues, AI recommendations, live evidence photo inspection, 1-click status transitions (*Accept & Start Work*, *Mark Resolved*), and internal maintenance notes.
   - **University Executive Admin Portal**: High-priority hazard escalation alerts, live Recharts analytics (*Complaints by Category*, *Status Distribution*, *Weekly Intake vs Resolution Trends*, *Average Resolution Times*), and complete ticket management with multi-criteria filtering.

4. **1-Click Instant Demo Role Switching**
   - Evaluators and faculty can switch between **Student**, **Staff**, and **Admin** instantly via the navigation bar without re-logging in.
   - Built-in "Faculty Demo Guide" drawer explaining the exact demonstration story.
   - "Reset Demo Data" button to restore pristine campus complaints at any time.

---

## 🛠️ Technology Stack

- **Frontend**: React 18 with TypeScript
- **Bundler & Dev Server**: Vite
- **Styling**: Tailwind CSS with custom academic technology design tokens
- **Icons**: Lucide React
- **Animations**: Framer Motion
- **Data Visualizations**: Recharts
- **Celebration Effects**: Canvas Confetti
- **State & Persistence**: LocalStorage persistence layer

---

## 🏃 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Development Server
```bash
npm run dev
```

The application will be accessible at:
```
http://localhost:5173/
```

### 3. Build for Production
```bash
npm run build
```

---

## 🎭 Demo Credentials

| Role | Email | Password |
|---|---|---|
| **Student** | `student@campusfix.ai` | `student123` |
| **Department Staff** | `staff@campusfix.ai` | `staff123` |
| **Administrator** | `admin@campusfix.ai` | `admin123` |

*(You can also use the 1-click role switcher in the top navigation bar or the fast demo buttons on the login screen).*

---

## 🎬 Recommended Presentation Flow for Faculty

1. **Landing Page**: View the hero ("Fix Campus Problems. Faster."), live telemetry preview, stats counter, and "How It Works" workflow.
2. **Student Reporting**:
   - Go to **Report a Problem**.
   - Click the preset *"Wi-Fi is not working in IT Block 2nd floor..."*.
   - Click **Analyze & Submit**.
   - Watch the animated AI multi-step scanner.
   - View the generated **AI Analysis Card** (Network, High Priority, Severity 7/10, IT Support, CF-1049).
3. **Admin Oversight**:
   - Switch role to **Admin** via top navbar.
   - View Recharts analytics and the **Critical Alerts Escalation Banner**.
4. **Staff Resolution**:
   - Switch role to **Staff** (select *IT Support*).
   - Click **Accept & Start Work** on ticket `#CF-1049`.
   - Add an operational note and click **Mark Resolved**.
5. **Student Verification**:
   - Switch back to **Student**.
   - Verify `#CF-1049` is marked **Resolved** with complete timeline timestamps.
   - Click **Confirm Issue Fixed**!
