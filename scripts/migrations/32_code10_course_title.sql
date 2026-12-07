-- 32_code10_course_title.sql
-- Store the heavy-vehicle course title learners already see in the app.
--
-- The course code stays 'code10'. Ids, slugs and URLs are not changed.
-- The app shows "Code 10, 11 & 14 (Heavy Vehicles)" from the course code
-- even before this file is run, so the site is correct either way.
--
-- A description is updated only when it still says "Code 10" and does not
-- already contain the new label. A drifted row is left as it is.
--
-- Run this yourself in the SQL editor when you are ready. Nothing in the
-- app or in CI applies it.

BEGIN;

UPDATE public.courses
SET title = 'Code 10, 11 & 14 (Heavy Vehicles)'
WHERE code = 'code10'
  AND title IS DISTINCT FROM 'Code 10, 11 & 14 (Heavy Vehicles)';

UPDATE public.courses
SET description = replace(description, 'Code 10', 'Code 10, 11 & 14')
WHERE code = 'code10'
  AND description IS NOT NULL
  AND position('Code 10' in description) > 0
  AND position('Code 10, 11 & 14' in description) = 0;

COMMIT;
