-- 33_quiz_question_vehicle_code.sql
-- Which licence code a paid question belongs to.
--
-- NULL means the question is shared. The Additional Quiz uses NULL for its
-- rules and signs, and code1, code8 or code10 for its controls. Other courses
-- leave the column null. The app hides the Additional Quiz until this column
-- and the seed rows exist.
--
-- Run this yourself in the SQL editor when you are ready. Nothing in the
-- app or in CI applies it.

BEGIN;

ALTER TABLE public.quiz_questions
  ADD COLUMN IF NOT EXISTS vehicle_code text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'quiz_questions_vehicle_code_check'
      AND conrelid = 'public.quiz_questions'::regclass
  ) THEN
    ALTER TABLE public.quiz_questions
      ADD CONSTRAINT quiz_questions_vehicle_code_check
      CHECK (vehicle_code IS NULL OR vehicle_code IN ('code1', 'code8', 'code10'));
  END IF;
END $$;

COMMENT ON COLUMN public.quiz_questions.vehicle_code IS
  'NULL = shared by every licence code. code1, code8 or code10 = that code only.';

COMMIT;

-- Rollback (run on its own, only if you want the column gone):
-- BEGIN;
-- ALTER TABLE public.quiz_questions DROP CONSTRAINT IF EXISTS quiz_questions_vehicle_code_check;
-- ALTER TABLE public.quiz_questions DROP COLUMN IF EXISTS vehicle_code;
-- COMMIT;
