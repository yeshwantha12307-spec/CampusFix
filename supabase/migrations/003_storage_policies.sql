-- CampusFix AI - Phase 1 Private Evidence Storage Bucket & RLS Policies
-- Execute in Supabase Dashboard -> SQL Editor AFTER 002_rls_policies.sql (step 3 of 3).
-- Object path convention: {tenant_id}/{complaint_id}/{filename}

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'complaint-evidence',
  'complaint-evidence',
  FALSE,
  5242880, -- 5 MB max per evidence photo
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Allow authorized tenant members to read private complaint evidence via signed URLs
CREATE POLICY storage_evidence_select_authorized
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'complaint-evidence'
    AND (
      public.is_superadmin()
      OR (
        (storage.foldername(name))[1] = public.current_user_tenant_id()::text
        AND (
          public.current_user_role() IN ('coordinator', 'admin')
          OR owner = auth.uid()
          OR EXISTS (
            SELECT 1
            FROM public.complaints c
            WHERE c.id::text = (storage.foldername(name))[2]
              AND c.tenant_id = public.current_user_tenant_id()
              AND (c.reporter_id = auth.uid() OR c.assigned_staff_id = auth.uid())
          )
        )
      )
    )
  );

-- Allow authenticated tenant members to upload evidence into their own tenant/complaint folder
CREATE POLICY storage_evidence_insert_authorized
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'complaint-evidence'
    AND (storage.foldername(name))[1] = public.current_user_tenant_id()::text
    AND (
      public.is_tenant_staff_or_above(public.current_user_tenant_id())
      OR EXISTS (
        SELECT 1
        FROM public.complaints c
        WHERE c.id::text = (storage.foldername(name))[2]
          AND c.tenant_id = public.current_user_tenant_id()
          AND c.reporter_id = auth.uid()
      )
    )
  );

