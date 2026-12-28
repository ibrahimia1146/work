import { afterEach, describe, expect, it, vi } from "vitest";
import { scanAttendanceRouter } from "./scanAttendance";
import { managementRouter } from "./management";
import * as db from "./db";
import * as educationDb from "./educationDb";
import type { TrpcContext } from "./_core/context";

type User = NonNullable<TrpcContext["user"]>;
function context(role: User["role"] = "admin"): TrpcContext {
  return {
    user: {
      id: 7,
      openId: `${role}-scan-test`,
      name: role,
      email: null,
      loginMethod: "test",
      role,
      accountStatus: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}
function caller(role: User["role"] = "admin") {
  return scanAttendanceRouter.createCaller(context(role));
}
function cairoDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

describe("scan and attendance integration", () => {
  afterEach(() => vi.restoreAllMocks());
  it("opens one attendance session, persists the grace period, and audits the action", async () => {
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({
      lesson: {
        id: 4,
        lessonDate: cairoDate(),
        status: "scheduled",
        branchId: 3,
        roomId: 8,
        gracePeriod: 10,
      },
    } as any);
    const create = vi.spyOn(db, "createAttendanceSession").mockResolvedValue({
      id: 11,
      lessonId: 4,
      status: "open",
      gracePeriod: 5,
    } as any);
    vi.spyOn(educationDb, "updateLesson").mockResolvedValue(undefined as any);
    vi.spyOn(db, "createQrScanLog").mockResolvedValue(undefined);
    const audit = vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    vi.spyOn(db, "getAttendanceSession").mockResolvedValue({
      session: { id: 11, status: "open", gracePeriod: 5 },
      lesson: { id: 4, branchId: 3 },
    } as any);

    await expect(
      caller().sessions.start({
        lessonId: 4,
        gracePeriod: 5,
        deviceInfo: "test-device",
      })
    ).resolves.toMatchObject({
      session: { id: 11, status: "open", gracePeriod: 5 },
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ lessonId: 4, gracePeriod: 5, startedBy: 7 })
    );
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "START_ATTENDANCE",
        entityType: "attendance_session",
        entityId: "11",
      })
    );
    vi.restoreAllMocks();
  });

  it("runs the clean attendance flow from start to QR scan to end", async () => {
    const lesson = {
      id: 4,
      lessonDate: cairoDate(),
      status: "in_progress",
      branchId: 3,
      roomId: 8,
      teacherId: 12,
      courseId: 9,
      startTime: "00:00",
      endTime: "23:59",
      gracePeriod: 10,
      priceSnapshot: "100.00",
      section: "A",
      groupName: "G1",
    };
    const student = {
      studentId: "EDU-001",
      fullName: "طالب تجريبي",
      registrationStatus: "active",
      branchId: 3,
      subscriptionStatus: "active",
    };
    const session = { id: 11, lessonId: 4, status: "open", gracePeriod: 10 };
    const createdAttendance = {
      id: 21,
      studentId: "EDU-001",
      status: "present",
      lessonId: 4,
    };
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({ lesson } as any);
    vi.spyOn(educationDb, "updateLesson").mockResolvedValue(undefined as any);
    vi.spyOn(db, "createAttendanceSession").mockResolvedValue(session as any);
    vi.spyOn(db, "getAttendanceSession").mockResolvedValue({
      session,
      lesson,
    } as any);
    vi.spyOn(db, "createQrScanLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createScanLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    vi.spyOn(db, "resolveStudentByQrValue").mockResolvedValue(student as any);
    vi.spyOn(db, "getStudentSubscriptionAccess").mockResolvedValue({
      status: "active",
      expiresAt: null,
    } as any);
    vi.spyOn(educationDb, "isFeatureEnabled").mockResolvedValue(false);
    vi.spyOn(educationDb, "isStudentLinkedToLesson").mockResolvedValue(true);
    vi.spyOn(db, "getAttendanceByStudentAndDate").mockResolvedValue(undefined);
    vi.spyOn(educationDb, "createAttendanceForLesson").mockResolvedValue(
      createdAttendance as any
    );
    vi.spyOn(db, "closeAttendanceSession").mockResolvedValue({
      session: {
        ...session,
        status: "closed",
        finalTotal: 1,
        finalPresent: 0,
        finalLate: 1,
        finalAbsent: 0,
        finalExcused: 0,
      },
    } as any);

    const scanCaller = caller();
    const managementCaller = managementRouter.createCaller(context());
    await expect(
      scanCaller.sessions.start({
        lessonId: 4,
        gracePeriod: 10,
        deviceInfo: "test",
      })
    ).resolves.toMatchObject({ session: { id: 11, status: "open" } });
    await expect(
      managementCaller.attendance.checkIn({
        studentId: "EDUQR:token",
        source: "camera",
        lessonId: 4,
        attendanceSessionId: 11,
      })
    ).resolves.toMatchObject({
      status: "success",
      attendanceStatus: "late",
      attendance: { id: 21 },
    });
    await expect(scanCaller.sessions.end({ id: 11 })).resolves.toMatchObject({
      session: { status: "closed", finalPresent: 0, finalLate: 1 },
    });
    expect(db.createQrScanLog).toHaveBeenCalledWith(
      expect.objectContaining({ scanType: "attendance", result: "success" })
    );
    expect(db.closeAttendanceSession).toHaveBeenCalledWith(11);
    vi.restoreAllMocks();
  });

  it("returns dashboard attendance statistics and breakdowns for the selected date", async () => {
    const stats = {
      date: "2026-08-25",
      present: 8,
      late: 2,
      absent: 3,
      excused: 1,
      rejectedAttempts: 1,
      activeStudents: 13,
      totalStudents: 14,
      attendancePercentage: 76.9,
      todayLessons: 4,
    };
    const breakdowns = {
      byTeacher: [{ id: 12, name: "مدرس الرياضيات", total: 6, present: 5 }],
      byCourse: [{ id: 9, name: "رياضيات", total: 6, present: 5 }],
      byGroup: [],
      consecutiveAbsences: [
        {
          studentId: "EDU-001",
          studentName: "طالب غائب",
          streak: 3,
          dates: ["2026-08-25", "2026-08-24", "2026-08-23"],
        },
      ],
    };
    const statsSpy = vi
      .spyOn(db, "getAttendanceStats")
      .mockResolvedValue(stats as any);
    const breakdownsSpy = vi
      .spyOn(db, "getAttendanceBreakdowns")
      .mockResolvedValue(breakdowns as any);
    const managementCaller = managementRouter.createCaller(context());
    await expect(
      managementCaller.attendance.stats({ date: "2026-08-25" })
    ).resolves.toEqual(stats);
    await expect(
      managementCaller.attendance.breakdowns({ date: "2026-08-25" })
    ).resolves.toEqual(breakdowns);
    expect(statsSpy).toHaveBeenCalledOnce();
    expect(breakdownsSpy).toHaveBeenCalledWith("2026-08-25");
    vi.restoreAllMocks();
  });

  it("blocks attendance sessions when the platform owner disables attendance registration", async () => {
    vi.spyOn(db, "listOrganizationIdsForUser").mockResolvedValue([]);
    vi.spyOn(db, "isPlatformFeatureEnabled").mockResolvedValue(false);

    await expect(
      caller().sessions.list({ date: cairoDate() })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: expect.stringContaining("FEATURE_NOT_ENABLED"),
    });
    vi.restoreAllMocks();
  });

  it("blocks attendance reports when the platform owner disables reporting", async () => {
    vi.spyOn(db, "listOrganizationIdsForUser").mockResolvedValue([]);
    vi.spyOn(db, "isPlatformFeatureEnabled").mockResolvedValue(false);

    const managementCaller = managementRouter.createCaller(context());
    await expect(
      managementCaller.attendance.stats({ date: cairoDate() })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: expect.stringContaining("FEATURE_NOT_ENABLED"),
    });
    vi.restoreAllMocks();
  });

  it("records center entry with the server timestamp and prevents a duplicate entry", async () => {
    vi.spyOn(db, "resolveStudentByQrValue").mockResolvedValue({
      studentId: "S-1",
      fullName: "طالب نشط",
      registrationStatus: "active",
      branchId: 3,
    } as any);
    vi.spyOn(db, "getCenterEntry")
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        id: 15,
        studentId: "S-1",
        branchId: 3,
        checkInTime: new Date(),
      } as any);
    const create = vi.spyOn(db, "createCenterEntry").mockResolvedValue({
      id: 15,
      studentId: "S-1",
      branchId: 3,
      checkInTime: new Date(),
    } as any);
    vi.spyOn(db, "createQrScanLog").mockResolvedValue(undefined);
    vi.spyOn(educationDb, "isFeatureEnabled").mockResolvedValue(false);

    await expect(
      caller().center.checkIn({
        credential: "EDUQR:token",
        branchId: 3,
        method: "usb",
      })
    ).resolves.toMatchObject({
      status: "success",
      student: { studentId: "S-1" },
    });
    await expect(
      caller().center.checkIn({
        credential: "EDUQR:token",
        branchId: 3,
        method: "usb",
      })
    ).resolves.toMatchObject({ status: "already_registered" });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: "S-1",
        branchId: 3,
        method: "usb",
        scannedBy: 7,
      })
    );
    expect(db.createQrScanLog).toHaveBeenCalledWith(
      expect.objectContaining({
        scanType: "center_check_in",
        result: "duplicate",
        failureReason: "ALREADY_CHECKED_IN",
      })
    );
    vi.restoreAllMocks();
  });
});
