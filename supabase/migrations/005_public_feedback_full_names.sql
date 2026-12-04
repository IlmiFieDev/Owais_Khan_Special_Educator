-- PROPOSED — wait for approval before running in production.
-- Aligns public.public_feedback with consented full-name display.
-- Does not change row data, RLS, or approval/consent values.
-- Eligible filter remains: approved + publication_consent + consent_to_display.

create or replace view public.public_feedback as
select
  id,
  case
    when name is null or length(trim(name)) = 0 then 'Anonymous'
    else trim(name)
  end as author,
  rating,
  message,
  city,
  created_at
from public.feedback
where status = 'approved'
  and consent_to_display = true
  and publication_consent = true;

-- Keep the view non-public to browsers; app reads via service-role API.
revoke all on public.public_feedback from anon, authenticated;
