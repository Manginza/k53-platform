#!/usr/bin/env python3
"""Write the Additional Quiz CSV and the idempotent seed migration.

Reads the reviewed question table, applies the content fixes, and writes:
  content/additional-quiz/questions.csv
  scripts/migrations/34_additional_quiz_seed.sql

Nothing here connects to a database.
"""

import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CSV_OUT = ROOT / "content" / "additional-quiz" / "questions.csv"
# The committed CSV already includes the content fixes. Re-running applies the
# same patches again and rewrites the seed from that file.
SOURCE = CSV_OUT
SQL_OUT = ROOT / "scripts" / "migrations" / "34_additional_quiz_seed.sql"

# Keyed by the CSV `no` column. Only the fields that change are listed.
PATCHES = {
    "29": {
        "option_a": "Only a vehicle delivering or loading goods, a maintenance vehicle, or an emergency vehicle may enter, at no more than 15 km/h, and it must give way to pedestrians",
        "explanation": "Sign R5 (SADC Road Traffic Signs Manual, Volume 1, May 2012, section 2.2.7) allows only a vehicle that is delivering or loading goods, a maintenance vehicle, or an emergency vehicle into the pedestrian area. Those vehicles must yield to pedestrians and must not go faster than 15 km/h unless another speed sign says so.",
        "reference": "SADC RTSM Vol. 1 (May 2012) s2.2.7 sign R5",
    },
    "40": {
        "option_c": "Pedestrians and children have right of way, and the general speed limit is 30 km/h",
        "explanation": "Sign R403 (SADC Road Traffic Signs Manual, Volume 1, May 2012, section 2.6.3) tells drivers to yield to pedestrians and to children who may be in the roadway, and to keep to a general speed limit of 30 km/h unless another speed sign is shown. A vehicle over 3 500 kg, or one with more than 10 passenger seats, may enter only for local access or delivery, and the area is not a through route.",
        "reference": "SADC RTSM Vol. 1 (May 2012) s2.6.3 sign R403",
    },
    "44": {
        "question": "Which vehicles does this sign stop from going any further?",
        "option_a": "Every vehicle that is towing a trailer",
        "option_b": "Goods vehicles",
        "option_c": "Buses and minibuses",
        "correct": "B",
        "explanation": "Sign R229 (SADC Road Traffic Signs Manual, Volume 1, May 2012, section 2.4.18) requires drivers of goods vehicles not to proceed beyond the sign. Buses are prohibited by a different sign (R227). When only goods vehicles over a stated gross vehicle mass are prohibited, the manual uses sign R230 (section 2.4.2), not R229. Section 2.1.7 note (3) uses 3 500 kg when it describes which trucks the heavy-vehicle signs are aimed at. That figure is not the wording of R229, so it is not the answer.",
        "reference": "SADC RTSM Vol. 1 (May 2012) s2.4.18 sign R229; s2.4.2 sign R230; s2.1.7 note (3)",
    },
    "66": {
        "question": "Heavy vehicle diagram: you turn left in a long truck. Which mirror do you check so the vehicle follows the correct course?",
        "option_a": "1, the interior rear-view mirror only",
        "option_b": "3, the side mirror on the side you are turning towards",
        "option_c": "11, the hooter",
        "correct": "B",
        "explanation": "The K53 heavy-vehicle mirror check says to check the mirror in the direction of the turn so the vehicle follows the correct course. Turning left, that is the left side mirror, numbered 3 on this diagram.",
        "reference": "K53 manual (Department of Transport), heavy motor vehicle, Mirrors Use item 5",
    },
    "67": {
        "question": "Heavy vehicle diagram: a closed load body blocks the view through the interior mirror. Which mirrors do you use to see behind the truck?",
        "option_a": "Only mirror 1, because the side mirrors are not accurate",
        "option_b": "No mirrors; reverse slowly and listen",
        "option_c": "The exterior mirrors numbered 3, because mirror 1 does not give enough vision",
        "correct": "C",
        "explanation": "The K53 heavy-vehicle mirror rules say to use the exterior mirrors when the interior mirror does not give enough vision, and to check both exterior mirrors when the cabin is enclosed. On this diagram the exterior mirrors are numbered 3.",
        "reference": "K53 manual (Department of Transport), heavy motor vehicle, Mirrors Use (interior mirror does not give enough vision; Note B, enclosed cabin)",
    },
}

CATEGORIES = {
    "rules": "Rule of the road",
    "signs": "Road sign",
    "controls": "Vehicle control",
}


def sql_quote(value: str | None) -> str:
    if value is None or value == "":
        return "NULL"
    return "'" + value.replace("'", "''") + "'"


def image_sql(image_file: str) -> tuple[str, str]:
    if not image_file:
        return "NULL", "NULL"
    return sql_quote(f"/images/additional-quiz/{image_file}"), sql_quote(image_file)


def vehicle_sql(course: str) -> str:
    if course == "all":
        return "NULL"
    if course in ("code1", "code8", "code10"):
        return sql_quote(course)
    raise SystemExit(f"unexpected course {course}")


def main() -> None:
    with SOURCE.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    if len(rows) != 80:
        raise SystemExit(f"expected 80 questions, got {len(rows)}")

    for row in rows:
        patch = PATCHES.get(row["no"])
        if patch:
            row.update(patch)
        letters = [row["option_a"].strip(), row["option_b"].strip(), row["option_c"].strip()]
        if row["correct"] not in ("A", "B", "C"):
            raise SystemExit(f"question {row['no']} has no single A/B/C key")
        if len(set(letters)) != 3 or any(not item for item in letters):
            raise SystemExit(f"question {row['no']} does not have three different options")

    CSV_OUT.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = list(rows[0].keys())
    with CSV_OUT.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)

    values = []
    for row in rows:
        image_url, image_ref = image_sql(row["image_file"].strip())
        values.append(
            "  ("
            + ", ".join([
                sql_quote(row["question"]),
                sql_quote(row["option_a"]),
                sql_quote(row["option_b"]),
                sql_quote(row["option_c"]),
                sql_quote(row["correct"]),
                image_url,
                image_ref,
                sql_quote(row["section"]),
                vehicle_sql(row["course"]),
                sql_quote(row["explanation"]),
                sql_quote(CATEGORIES[row["section"]]),
            ])
            + ")"
        )

    sql = f"""-- 34_additional_quiz_seed.sql
-- Additional Quiz questions, plus the Code 1 course page that opens them.
--
-- Run after 31_quiz_question_section.sql (column section) and
-- 33_quiz_question_vehicle_code.sql (column vehicle_code). Question
-- explanations also need scripts/migrations/26 and 27.
--
-- One course, code additional-quiz, holds 80 questions: 28 shared rules,
-- 28 shared signs (vehicle_code NULL) and 8 controls each for code8,
-- code10 and code1. A separate course, code code1, is only the motorcycle
-- entry page. It has no questions of its own.
--
-- Safe to run again. A question whose text is already stored is updated.
-- A new stem is inserted. A reviewed explanation is left alone. Code 1 is
-- not removed if it has gained questions of its own.
--
-- Run this yourself in the SQL editor when you are ready. Nothing in the
-- app or in CI applies it.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'quiz_questions' AND column_name = 'section'
  ) THEN
    RAISE EXCEPTION 'quiz_questions.section is missing. Run 31_quiz_question_section.sql first.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'quiz_questions' AND column_name = 'vehicle_code'
  ) THEN
    RAISE EXCEPTION 'quiz_questions.vehicle_code is missing. Run 33_quiz_question_vehicle_code.sql first.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'question_explanations' AND column_name = 'category'
  ) THEN
    RAISE EXCEPTION 'question_explanations.category is missing. Run migrations 26 and 27 first.';
  END IF;
END $$;

INSERT INTO public.courses (title, description, code)
VALUES
  (
    'Additional Quiz',
    'Paid extra exam paper: 28 rules, 28 signs and 8 controls for one licence code. Open it from the Code 8, Code 10, 11 & 14, or Code 1 course page.',
    'additional-quiz'
  ),
  (
    'Code 1 (Motorcycle)',
    'Paid Additional Quiz for a motorcycle learner''s licence (Code 1). 28 rules, 28 signs and 8 motorcycle controls. Full access is required.',
    'code1'
  )
ON CONFLICT (code) DO UPDATE
SET title = EXCLUDED.title,
    description = EXCLUDED.description
WHERE public.courses.title IS DISTINCT FROM EXCLUDED.title
   OR public.courses.description IS DISTINCT FROM EXCLUDED.description;

WITH v(question, option_a, option_b, option_c, correct_answer, image_url, image_ref, section, vehicle_code, why, category) AS (
VALUES
{",\n".join(values)}
),
c AS (
  SELECT id FROM public.courses WHERE code = 'additional-quiz'
),
updated AS (
  UPDATE public.quiz_questions AS q
  SET option_a = v.option_a,
      option_b = v.option_b,
      option_c = v.option_c,
      correct_answer = v.correct_answer,
      image_url = v.image_url,
      image_ref = v.image_ref,
      section = v.section,
      vehicle_code = v.vehicle_code,
      test_number = 1
  FROM v
  CROSS JOIN c
  WHERE q.course_id = c.id
    AND q.question = v.question
  RETURNING q.id, q.question
),
inserted AS (
  INSERT INTO public.quiz_questions
    (course_id, test_number, question, option_a, option_b, option_c, correct_answer, image_url, image_ref, section, vehicle_code)
  SELECT c.id, 1, v.question, v.option_a, v.option_b, v.option_c, v.correct_answer, v.image_url, v.image_ref, v.section, v.vehicle_code
  FROM v
  CROSS JOIN c
  WHERE NOT EXISTS (
    SELECT 1 FROM public.quiz_questions AS q
    WHERE q.course_id = c.id AND q.question = v.question
  )
  RETURNING id, question
),
allq AS (
  SELECT id, question FROM updated
  UNION
  SELECT id, question FROM inserted
)
INSERT INTO public.question_explanations (question_id, why, source, reviewed, category)
SELECT allq.id, v.why, 'seed', false, v.category
FROM allq
JOIN v ON v.question = allq.question
ON CONFLICT (question_id) DO UPDATE
SET why = EXCLUDED.why,
    category = EXCLUDED.category,
    source = 'seed',
    updated_at = now()
WHERE public.question_explanations.reviewed = false
  AND public.question_explanations.source IS DISTINCT FROM 'manual';

COMMIT;

-- Rollback (run on its own, only if you want these rows gone):
-- BEGIN;
-- DELETE FROM public.question_explanations
-- WHERE question_id IN (
--   SELECT q.id
--   FROM public.quiz_questions AS q
--   JOIN public.courses AS c ON c.id = q.course_id
--   WHERE c.code = 'additional-quiz'
-- );
-- DELETE FROM public.quiz_questions
-- WHERE course_id IN (SELECT id FROM public.courses WHERE code = 'additional-quiz');
-- DELETE FROM public.courses
-- WHERE code = 'additional-quiz';
-- DELETE FROM public.courses AS c
-- WHERE c.code = 'code1'
--   AND NOT EXISTS (SELECT 1 FROM public.quiz_questions AS q WHERE q.course_id = c.id);
-- COMMIT;
"""
    SQL_OUT.write_text(sql, encoding="utf-8")
    print(f"wrote {CSV_OUT} and {SQL_OUT} ({len(rows)} questions)")


if __name__ == "__main__":
    main()
