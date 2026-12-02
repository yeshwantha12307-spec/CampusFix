# CampusFix AI — Supabase Integration & Database Guide

> **WARNING — DO NOT RUN `migrations/001_initial_schema.sql`, `002_rls_policies.sql`, OR `003_storage_policies.sql` ON THE RESTORED DATABASE.**
> Those Phase 1 draft migrations target an empty greenfield schema (`tenants`, `profiles`, `complaints`, `complaint_evidence`). Your restored Supabase project already contains a populated 20-table schema (`users`, `colleges`, `problems`, `attachments`, `problem_assignments`, `problem_status_history`, `reporter_confirmations`, `problem_comments`, `audit_logs`, `notifications`, `routing_rules`, etc.) and the private `ticket-attachments` storage bucket.

---

## 1. Local Environment Setup
1. Copy `.env.example` to `.env.local` (gitignored).
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`.
3. Optionally configure `VITE_ALLOWED_EMAIL_DOMAINS` (comma-separated, e.g. `mamcet.com,mamcet.org.in`) to restrict public student signups to institutional email domains.
4. **Never** place `service_role` keys in `.env.local` or `.env.example`.

## 2. Read-Only Schema & Security Inspection (Required Before Additive Hardening SQL)
Run [`audit/000_inspect_existing_schema.sql`](audit/000_inspect_existing_schema.sql) in **Supabase Dashboard → SQL Editor** (`SELECT`-only, non-destructive) to export:
- Exact column names & types for the 20 existing tables (`180` columns)
- Exact definitions of `auth_is_mamcet_user()`, `auth_current_user_role()`, `auth_is_admin()`, `auth_is_staff()`, and `rls_auto_enable()`
- Existing `38` RLS policies, `68` constraints, `36` indexes, and `ticket-attachments` storage policies

Once exported, additive non-destructive hardening migrations (missing `problem_assignments` policies, role-escalation guards, `problems` column/status protections, `audit_logs` immutability, college isolation, and storage object policies) and exact 20-table Postgres CRUD services can be finalized without guessing column names.
