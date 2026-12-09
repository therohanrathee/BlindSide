-- ============================================================================
-- BlindSide — Migration 025: Add Sushant University (Email OTP Verified)
-- ============================================================================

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
VALUES (
  'Sushant University',
  'sushantuniversity.edu.in',
  'Gurugram',
  'Haryana',
  true,
  'email_otp',
  NULL,
  '{}'::text[],
  28.431200,
  77.112500
)
ON CONFLICT (email_domain) DO NOTHING;
