-- ============================================================================
-- BlindSide — Migration 024: Student ID Card Retention & Daily Garbage Collection Update
-- Updates `blindside-daily-garbage-collection` (4:00 AM UTC) to also trigger
-- `/api/cron/garbage-collection` via pg_net so expired ID card files are cleanly
-- removed via the Supabase Storage API (without leaving orphaned S3 objects).
--
-- IMPORTANT: Replace <YOUR_APP_URL> and <YOUR_CRON_SECRET> before executing!
-- ============================================================================

-- 1. Allow `id_card_image_path` to be cleared after storage purge while keeping audit trail & unique roll #
ALTER TABLE public.university_id_verifications
  ALTER COLUMN id_card_image_path DROP NOT NULL;

ALTER TABLE public.university_id_verifications
  ADD COLUMN IF NOT EXISTS image_purged_at timestamp with time zone;

CREATE INDEX IF NOT EXISTS idx_uni_id_verif_purge_lookup
  ON public.university_id_verifications (status, reviewed_at)
  WHERE id_card_image_path IS NOT NULL;

-- 2. Ensure pg_cron and pg_net extensions are enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 3. Replace the existing daily garbage collection job in-place
SELECT cron.unschedule('blindside-daily-garbage-collection')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'blindside-daily-garbage-collection'
);

SELECT cron.schedule(
  'blindside-daily-garbage-collection',
  '0 4 * * *',
  $$
    -- 1. Delete used or expired OTPs
    DELETE FROM public.otp_verifications
    WHERE is_used = true OR expires_at < now();

    -- 2. Delete used or expired password reset tokens
    DELETE FROM public.password_reset_tokens
    WHERE is_used = true OR expires_at < now();

    -- 3. Delete messages for any match that has been marked as expired
    DELETE FROM public.messages
    WHERE match_id IN (
      SELECT id FROM public.matches WHERE status = 'expired'
    );

    -- 4. Purge expired verified/closed student ID card images via Supabase Storage API
    SELECT net.http_get(
      url := 'https://<YOUR_APP_URL>/api/cron/garbage-collection',
      headers := jsonb_build_object('Authorization', 'Bearer <YOUR_CRON_SECRET>')
    );
  $$
);
