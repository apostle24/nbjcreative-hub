-- Tighten Academy browser-role access without changing published course visibility.
-- Policies whose predicates require auth.uid() belong to authenticated callers,
-- not the database PUBLIC role. Public SELECT policies for published courses,
-- reviews, curriculum and preview lessons remain public.

ALTER POLICY "Students and course instructors can view certificates"
  ON public.academy_certificates TO authenticated;

ALTER POLICY "Instructors manage own academy courses"
  ON public.academy_courses TO authenticated;

ALTER POLICY "Instructors view course enrolments"
  ON public.academy_enrollments TO authenticated;
ALTER POLICY "Students enrol themselves in free published courses"
  ON public.academy_enrollments TO authenticated;
ALTER POLICY "Students view own enrollments"
  ON public.academy_enrollments TO authenticated;

ALTER POLICY "Students manage own lesson progress"
  ON public.academy_lesson_progress TO authenticated;

ALTER POLICY "Instructors manage own lessons"
  ON public.academy_lessons TO authenticated;

ALTER POLICY "Only instructors can manage answer keys"
  ON public.academy_quiz_answer_keys TO authenticated;

ALTER POLICY "Students create and view own quiz attempts"
  ON public.academy_quiz_attempts TO authenticated;
ALTER POLICY "Students start attempts for enrolled quizzes"
  ON public.academy_quiz_attempts TO authenticated;

ALTER POLICY "Instructors manage quiz questions"
  ON public.academy_quiz_questions TO authenticated;
ALTER POLICY "Quiz questions visible to enrolled students and instructors"
  ON public.academy_quiz_questions TO authenticated;

ALTER POLICY "Instructors manage own quizzes"
  ON public.academy_quizzes TO authenticated;
ALTER POLICY "Published quizzes visible to enrolled students"
  ON public.academy_quizzes TO authenticated;

ALTER POLICY "Instructors manage own course sections"
  ON public.academy_sections TO authenticated;

-- No Academy workflow should write directly as an anonymous visitor.
REVOKE INSERT, UPDATE, DELETE ON TABLE
  public.academy_certificates,
  public.academy_course_reviews,
  public.academy_courses,
  public.academy_enrollments,
  public.academy_finance_audit_log,
  public.academy_instructor_earnings,
  public.academy_instructor_payout_requests,
  public.academy_lesson_progress,
  public.academy_lessons,
  public.academy_notifications,
  public.academy_payment_transactions,
  public.academy_quiz_answer_keys,
  public.academy_quiz_attempts,
  public.academy_quiz_questions,
  public.academy_quiz_responses,
  public.academy_quizzes,
  public.academy_sections
FROM anon;

-- These records are private to authenticated students/instructors or server-side
-- finance workflows. Public certificate verification remains available through
-- the dedicated verify_academy_certificate() function.
REVOKE SELECT ON TABLE
  public.academy_certificates,
  public.academy_enrollments,
  public.academy_instructor_earnings,
  public.academy_lesson_progress,
  public.academy_quiz_answer_keys,
  public.academy_quiz_attempts,
  public.academy_quiz_questions,
  public.academy_quiz_responses,
  public.academy_quizzes
FROM anon;
