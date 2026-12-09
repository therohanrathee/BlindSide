-- ============================================
-- BlindSide Seed Data — Universities
-- ============================================

insert into public.universities (
  name,
  email_domain,
  city,
  state,
  verification_method,
  id_roll_length,
  id_card_keywords,
  latitude,
  longitude
) values
  (
    'K.R. Mangalam University',
    'krmu.edu.in',
    'Gurugram',
    'Haryana',
    'email_otp',
    null,
    '{}'::text[],
    28.271900,
    77.068500
  ),
  (
    'Sushant University',
    'sushantuniversity.edu.in',
    'Gurugram',
    'Haryana',
    'email_otp',
    null,
    '{}'::text[],
    28.431200,
    77.112500
  )
on conflict (email_domain) do nothing;

insert into public.universities (
  name,
  email_domain,
  city,
  state,
  verification_method,
  id_roll_length,
  id_card_keywords,
  latitude,
  longitude
)
select
  'Gurugram University',
  null,
  'Gurugram',
  'Haryana',
  'id_card',
  12,
  array['gurugram university', 'haryana act', 'id-cum-library'],
  28.431600,
  77.090600
where not exists (
  select 1 from public.universities where lower(name) = 'gurugram university'
);
