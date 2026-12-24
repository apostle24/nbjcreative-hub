-- Remove database-level DDL privileges that browser/API roles do not need.
-- RLS does not apply to TRUNCATE. REFERENCES and TRIGGER are schema-management
-- capabilities and must not be granted to anonymous or signed-in application users.
-- Existing SELECT/INSERT/UPDATE/DELETE grants are deliberately left unchanged.

revoke truncate, references, trigger on table
  public.academy_certificates,
  public.academy_course_reviews,
  public.academy_courses,
  public.academy_enrollments,
  public.academy_instructor_earnings,
  public.academy_lesson_progress,
  public.academy_lessons,
  public.academy_quiz_answer_keys,
  public.academy_quiz_attempts,
  public.academy_quiz_questions,
  public.academy_quiz_responses,
  public.academy_quizzes,
  public.academy_sections,
  public.product_files,
  public.product_reviews
from public, anon, authenticated;
