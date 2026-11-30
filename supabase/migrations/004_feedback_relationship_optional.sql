-- Make feedback.relationship optional for new submissions.
-- Does not drop the column, constraints on allowed values, or existing rows.

alter table public.feedback
  alter column relationship drop not null;
