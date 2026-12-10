import { describe, expect, it } from "vitest";
import { isAcademyCourseReadyForEnrollment } from "../lib/academy-course-readiness";

describe("Academy course enrolment readiness", () => {
  it("allows enrolment when at least one lesson exists", () => {
    expect(isAcademyCourseReadyForEnrollment(1)).toBe(true);
    expect(isAcademyCourseReadyForEnrollment(4)).toBe(true);
  });

  it("blocks enrolment when lesson content is missing or the count is invalid", () => {
    expect(isAcademyCourseReadyForEnrollment(0)).toBe(false);
    expect(isAcademyCourseReadyForEnrollment(null)).toBe(false);
    expect(isAcademyCourseReadyForEnrollment(undefined)).toBe(false);
    expect(isAcademyCourseReadyForEnrollment(-1)).toBe(false);
    expect(isAcademyCourseReadyForEnrollment(1.5)).toBe(false);
  });
});
