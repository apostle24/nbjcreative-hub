export function isAcademyCourseReadyForEnrollment(lessonCount: number | null | undefined): boolean {
  return Number.isInteger(lessonCount) && Number(lessonCount) > 0;
}
