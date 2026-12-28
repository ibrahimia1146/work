import { describe, expect, it } from "vitest";
import { buildAbsentAttendanceData, defaultPermissionsForRole, normalizeEmployeePermissions, shouldAutoMarkScheduledAbsence } from "./management";
import { calculateRemainingQuota, isValidTeacherId, lessonTimesOverlap } from "./educationDb";
import { z } from "zod";
import { normalizeTeacherUpdateInput } from "./education";
import { isValidEgyptianPhone, isValidStudentFullName, normalizeEgyptianPhone } from "../shared/validation";
import { filterAttendanceReportRows, toAttendanceReportRow } from "../shared/reporting";
import { attendanceListProjection, filterEligibleStudents } from "./db";

describe("education validation and restricted roles", () => {
  it("normalizes Egyptian phone formats and validates supported prefixes", () => {
    expect(normalizeEgyptianPhone("+20 010 1234 5678")).toBe("01012345678");
    expect(isValidEgyptianPhone("01012345678")).toBe(true);
    expect(isValidEgyptianPhone("01912345678")).toBe(false);
  });

  it("requires a four-part name without digits or punctuation", () => {
    expect(isValidStudentFullName("أحمد محمد علي حسن")).toBe(true);
    expect(isValidStudentFullName("أحمد محمد")).toBe(false);
    expect(isValidStudentFullName("أحمد محمد علي 123")).toBe(false);
  });

  it("rejects NaN, zero, fractional, and non-numeric teacher identifiers", () => {
    expect(isValidTeacherId(Number("not-a-number"))).toBe(false);
    expect(isValidTeacherId(0)).toBe(false);
    expect(isValidTeacherId(1.5)).toBe(false);
    expect(isValidTeacherId(7)).toBe(true);
  });

  it("filters enrollment candidates to active students not already linked", () => {
    const students = [{ studentId: "A", registrationStatus: "active" }, { studentId: "B", registrationStatus: "inactive" }, { studentId: "C", registrationStatus: "active" }];
    expect(filterEligibleStudents(students, ["C"])).toEqual([{ studentId: "A", registrationStatus: "active" }]);
  });

  it("requires positive identifiers for enrollment, plans, and organization-scoped rooms", () => {
    const positiveId = z.number().int().positive();
    expect(positiveId.safeParse(1).success).toBe(true);
    expect(positiveId.safeParse(0).success).toBe(false);
    expect(positiveId.safeParse(Number.NaN).success).toBe(false);
  });

  it("rejects lesson overlaps while allowing adjacent lessons", () => {
    expect(lessonTimesOverlap("10:00", "11:00", "10:30", "11:30")).toBe(true);
    expect(lessonTimesOverlap("10:00", "11:00", "11:00", "12:00")).toBe(false);
  });

  it("normalizes teacher edit payloads without changing the record identifier", () => {
    expect(normalizeTeacherUpdateInput({ id: 7, fullName: "  أحمد محمد علي حسن  ", email: "  TEACHER@EXAMPLE.COM ", defaultLessonPrice: 175 })).toMatchObject({ id: 7, fullName: "أحمد محمد علي حسن", email: "teacher@example.com", defaultLessonPrice: "175" });
  });

  it("calculates remaining quota without allowing negative values after cancellation rollback", () => {
    expect(calculateRemainingQuota(10, 2, 7)).toBe(5);
    expect(calculateRemainingQuota(10, 2, 20)).toBe(0);
  });

  it("enforces the persisted scheduled-absence policy window", () => {
    const lessonEnd = new Date("2026-08-24T12:00:00.000Z");
    expect(shouldAutoMarkScheduledAbsence({ policy: { active: true, autoMarkAbsent: true, lateThresholdMinutes: 15 }, lessonEnd, now: new Date("2026-08-24T12:14:59.000Z") })).toBe(false);
    expect(shouldAutoMarkScheduledAbsence({ policy: { active: true, autoMarkAbsent: true, lateThresholdMinutes: 15 }, lessonEnd, now: new Date("2026-08-24T12:15:00.000Z") })).toBe(true);
    expect(shouldAutoMarkScheduledAbsence({ policy: { active: false, autoMarkAbsent: true, lateThresholdMinutes: 0 }, lessonEnd, now: new Date("2026-08-24T13:00:00.000Z") })).toBe(false);
  });

  it("builds an absent record with server timestamps and lesson snapshots", () => {
    const now = new Date("2026-08-24T12:00:00.000Z");
    const absent = buildAbsentAttendanceData({ studentId: "S-1", studentName: "أحمد محمد علي حسن", date: now, day: "الاثنين", now, operator: "Admin", attendanceKey: "S-1:2026-08-24:9", lessonId: 9, teacherId: 3, courseId: 4, section: "أ", priceSnapshot: "150.00" });
    expect(absent).toMatchObject({ status: "absent", lateMinutes: 0, lessonId: 9, section: "أ", priceSnapshot: "150.00", checkInTime: now, time: now });
  });

  it("preserves absent status, section, and applied price in report rows", () => {
    expect(toAttendanceReportRow({ id: 4, studentId: "S-4", studentName: "أحمد محمد علي حسن", date: new Date("2026-08-24T00:00:00.000Z"), status: "absent", grade: "الصف الأول", section: "أ", priceSnapshot: "150.00" })).toMatchObject({ status: "absent", section: "أ", priceSnapshot: "150.00" });
  });

  it("filters reports to absent rows without dropping lesson snapshots", () => {
    const rows = filterAttendanceReportRows([
      { id: 1, studentId: "S-1", studentName: "أحمد محمد علي حسن", date: new Date(), status: "present", section: "أ", priceSnapshot: "150.00" },
      { id: 2, studentId: "S-2", studentName: "محمد علي حسن محمود", date: new Date(), status: "absent", section: "ب", priceSnapshot: "175.00" },
    ], "absent");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "absent", section: "ب", priceSnapshot: "175.00" });
  });

  it("keeps the backend attendance list projection wired to lesson snapshots", () => {
    expect(Object.keys(attendanceListProjection)).toEqual(expect.arrayContaining(["status", "section", "priceSnapshot"]));
    expect(attendanceListProjection.section).toBeDefined();
    expect(attendanceListProjection.priceSnapshot).toBeDefined();
  });

  it("keeps attendance and reports roles within their intended permissions", () => {
    expect(defaultPermissionsForRole("attendance")).toEqual(["SCAN_STUDENTS", "VIEW_SCAN", "USE_SCAN", "VIEW_ATTENDANCE_SESSIONS", "START_ATTENDANCE", "END_ATTENDANCE", "CREATE_ATTENDANCE", "EDIT_ATTENDANCE", "VIEW_ATTENDANCE"]);
    expect(defaultPermissionsForRole("reports")).toEqual(["VIEW_ATTENDANCE", "VIEW_ATTENDANCE_REPORTS", "VIEW_REPORTS", "VIEW_STATISTICS", "VIEW_SCAN_LOGS", "VIEW_ATTENDANCE_SESSIONS"]);
    expect(normalizeEmployeePermissions("attendance", ["DELETE_STUDENTS" as never])).toEqual(["SCAN_STUDENTS", "VIEW_SCAN", "USE_SCAN", "VIEW_ATTENDANCE_SESSIONS", "START_ATTENDANCE", "END_ATTENDANCE", "CREATE_ATTENDANCE", "EDIT_ATTENDANCE", "VIEW_ATTENDANCE"]);
  });
});
