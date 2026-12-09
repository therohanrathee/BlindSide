-- ============================================================================
-- BlindSide — Migration 023: Multi-University Setup, ID Card Verification & 3-Tier Match Scope
-- ============================================================================

-- 1. Extend public.universities to support ID-card verification and coordinates
ALTER TABLE public.universities
  ALTER COLUMN email_domain DROP NOT NULL;

ALTER TABLE public.universities
  ADD COLUMN IF NOT EXISTS verification_method text NOT NULL DEFAULT 'email_otp'
    CHECK (verification_method IN ('email_otp', 'id_card', 'both')),
  ADD COLUMN IF NOT EXISTS id_roll_length integer,
  ADD COLUMN IF NOT EXISTS id_card_keywords text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS latitude numeric(9,6),
  ADD COLUMN IF NOT EXISTS longitude numeric(9,6);

-- Update K.R. Mangalam University metadata (coordinates + verification method)
UPDATE public.universities
SET verification_method = 'email_otp',
    latitude = COALESCE(latitude, 28.271900),
    longitude = COALESCE(longitude, 77.068500)
WHERE lower(email_domain) = 'krmu.edu.in'
   OR lower(name) LIKE '%mangalam%';

-- Seed Gurugram University (ID-card verified, no student email domain)
INSERT INTO public.universities (
  name,
  email_domain,
  city,
  state,
  is_active,
  verification_method,
  id_roll_length,
  id_card_keywords,
  latitude,
  longitude
)
SELECT
  'Gurugram University',
  NULL,
  'Gurugram',
  'Haryana',
  true,
  'id_card',
  12,
  ARRAY['gurugram university', 'haryana act', 'id-cum-library'],
  28.431600,
  77.090600
WHERE NOT EXISTS (
  SELECT 1 FROM public.universities WHERE lower(name) = 'gurugram university'
);

-- 2. Create public.university_id_verifications table (audit log + admin queue)
CREATE TABLE IF NOT EXISTS public.university_id_verifications (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  id_card_image_path text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'auto_verified', 'approved', 'rejected', 'revoked')),
  barcode_roll_number text,
  extracted_name text,
  extracted_course text,
  extracted_valid_upto date,
  extracted_enrollment_code text,
  ocr_raw_text text,
  check_name_matched boolean NOT NULL DEFAULT false,
  check_barcode_valid boolean NOT NULL DEFAULT false,
  check_not_expired boolean NOT NULL DEFAULT false,
  check_university_matched boolean NOT NULL DEFAULT false,
  check_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  admin_notes text,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_uni_id_verif_user_created
  ON public.university_id_verifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_uni_id_verif_status_created
  ON public.university_id_verifications (status, created_at DESC);

-- Prevent duplicate verified accounts using the same university roll/barcode number
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_verified_university_roll
  ON public.university_id_verifications (university_id, barcode_roll_number)
  WHERE status IN ('auto_verified', 'approved') AND barcode_roll_number IS NOT NULL;

ALTER TABLE public.university_id_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own ID verifications" ON public.university_id_verifications;
CREATE POLICY "Users can read their own ID verifications"
  ON public.university_id_verifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Note: INSERT / UPDATE / DELETE on university_id_verifications are strictly performed
-- via server-side API routes using the service_role admin client.

-- 3. Dedicated private storage bucket for student ID cards (isolated from profile photos)
INSERT INTO storage.buckets (id, name, public)
VALUES ('student-ids', 'student-ids', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users can upload own student IDs" ON storage.objects;
CREATE POLICY "Users can upload own student IDs"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'student-ids'
    AND split_part(name, '/', 1) = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can read own student IDs" ON storage.objects;
CREATE POLICY "Users can read own student IDs"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'student-ids'
    AND split_part(name, '/', 1) = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete own student IDs" ON storage.objects;
CREATE POLICY "Users can delete own student IDs"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'student-ids'
    AND split_part(name, '/', 1) = auth.uid()::text
  );

-- 4. Expand match_requests.scope constraint for 3-tier matching (plus legacy 'city')
ALTER TABLE public.match_requests
  DROP CONSTRAINT IF EXISTS match_requests_scope_check;

ALTER TABLE public.match_requests
  ADD CONSTRAINT match_requests_scope_check
  CHECK (scope IN ('university', 'nearby', 'all', 'city'));

-- 5. Protect users.is_university_verified & is_suspended from direct client tampering
CREATE OR REPLACE FUNCTION public.protect_user_sensitive_columns()
RETURNS TRIGGER AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.is_university_verified IS DISTINCT FROM OLD.is_university_verified THEN
    RAISE EXCEPTION 'Unauthorized update to is_university_verified';
  END IF;

  IF NEW.is_suspended IS DISTINCT FROM OLD.is_suspended THEN
    RAISE EXCEPTION 'Unauthorized update to is_suspended';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_protect_user_sensitive_columns ON public.users;
CREATE TRIGGER trg_protect_user_sensitive_columns
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE PROCEDURE public.protect_user_sensitive_columns();
