-- Every lead goal has a center statement.
-- Existing goals with no statement (or only spaces) get their title first.
UPDATE public.lead_goals
SET center_statement = title
WHERE center_statement IS NULL OR btrim(center_statement) = '';

ALTER TABLE public.lead_goals
  ALTER COLUMN center_statement SET NOT NULL,
  ADD CONSTRAINT lead_goals_center_statement_not_blank CHECK (btrim(center_statement) <> '');
