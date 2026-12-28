import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_MANAGER_PERMISSIONS,
  DEFAULT_SCANNER_PERMISSIONS,
  DEFAULT_STAFF_PERMISSIONS,
  DEFAULT_MASTER_ADMIN_PERMISSIONS,
  DEFAULT_PLATFORM_OWNER_PERMISSIONS,
  isRapidScanDuplicate,
  normalizeStudentId,
} from "../shared/eduHub";
import {
  cairoDayBounds,
  defaultPermissionsForRole,
  hashPassword,
  managementRouter,
  normalizeEmployeePermissions,
  verifyPassword,
} from "./management";
import * as db from "./db";
import * as educationDb from "./educationDb";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createCaller(role: AuthenticatedUser["role"] = "user") {
  const user: AuthenticatedUser = {
    id: 42,
    openId: "scanner-test",
    email: "scanner@example.com",
    name: "Scanner Test",
    loginMethod: "employee",
    role,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  const ctx: TrpcContext = {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
  return managementRouter.createCaller(ctx);
}

describe("employee security helpers", () => {
  it("hashes and verifies passwords without storing the raw password", () => {
    const encoded = hashPassword("correct horse battery staple");
    expect(encoded).not.toContain("correct horse battery staple");
    expect(verifyPassword("correct horse battery staple", encoded)).toBe(true);
    expect(verifyPassword("wrong password", encoded)).toBe(false);
  });

  it("isolates Platform Owner permissions from Super Admin permissions", () => {
    expect(DEFAULT_PLATFORM_OWNER_PERMISSIONS).toContain("PLATFORM_MANAGE");
    expect(DEFAULT_MASTER_ADMIN_PERMISSIONS).not.toContain("PLATFORM_MANAGE");
  });

  it("keeps manager permissions broader than staff permissions", () => {
    expect(DEFAULT_MANAGER_PERMISSIONS).toContain("EDIT_STUDENT");
    expect(DEFAULT_STAFF_PERMISSIONS).not.toContain("EDIT_STUDENT");
  });

  it("gives scanner employees only the scanner capability", () => {
    expect(DEFAULT_SCANNER_PERMISSIONS).toEqual([
      "SCAN_STUDENTS",
      "VIEW_SCAN",
      "USE_SCAN",
    ]);
    expect(defaultPermissionsForRole("scanner")).toEqual([
      "SCAN_STUDENTS",
      "VIEW_SCAN",
      "USE_SCAN",
    ]);
    expect(
      normalizeEmployeePermissions("scanner", [
        "SCAN_STUDENTS",
        "VIEW_SCAN",
        "USE_SCAN",
        "DELETE_STUDENT",
      ])
    ).toEqual(["SCAN_STUDENTS", "VIEW_SCAN", "USE_SCAN"]);
  });

  it("allows Platform Owner to access operational student APIs", async () => {
    await expect(
      createCaller("platform_owner").students.list({
        search: "",
        limit: 10,
        offset: 0,
      })
    ).resolves.toEqual([]);
  });

  it("allows an active scanner employee to look up a student", async () => {
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["SCAN_STUDENTS"]),
    } as any);
    const student = { studentId: "S-100", fullName: "Student Example" };
    vi.spyOn(db, "getStudentByStudentId").mockResolvedValue(student as any);
    await expect(
      createCaller().scanner.lookup({ studentId: "S-100" })
    ).resolves.toEqual({ found: true, student });
    vi.restoreAllMocks();
  });

  it("returns a safe not-found response for an unknown student", async () => {
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["SCAN_STUDENTS"]),
    } as any);
    vi.spyOn(db, "getStudentByStudentId").mockResolvedValue(null);
    await expect(
      createCaller().scanner.lookup({ studentId: "missing" })
    ).resolves.toEqual({ found: false, student: null });
    vi.restoreAllMocks();
  });

  it("rejects employees without the scan permission", async () => {
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify([]),
    } as any);
    await expect(
      createCaller().scanner.lookup({ studentId: "S-100" })
    ).rejects.toThrow("Missing permission: SCAN_STUDENTS");
    vi.restoreAllMocks();
  });

  it("records a valid check-in using server time and the requested source", async () => {
    const student = {
      studentId: "S-100",
      fullName: "Student Example",
      educationalStage: "ثانوي",
      grade: "الصف الأول الثانوي",
    };
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["CREATE_ATTENDANCE"]),
    } as any);
    vi.spyOn(db, "getStudentByStudentId").mockResolvedValue(student as any);
    vi.spyOn(db, "getAttendanceByStudentAndDate").mockResolvedValue(undefined);
    vi.spyOn(db, "createAttendance").mockResolvedValue({
      id: 7,
      studentId: "S-100",
      studentName: student.fullName,
      status: "present",
    } as any);
    vi.spyOn(db, "createScanLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    const result = await createCaller().attendance.checkIn({
      studentId: "S-100",
      source: "hardware",
    });
    expect(result.status).toBe("success");
    expect(result.student?.fullName).toBe(student.fullName);
    expect(result.serverTimestamp).toEqual(expect.any(Date));
    expect(result.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.day).toBeTruthy();
    expect(db.createAttendance).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: "S-100",
        studentName: student.fullName,
        status: "present",
        device: "hardware",
        checkInTime: expect.any(Date),
        time: expect.any(Date),
      })
    );
    vi.restoreAllMocks();
  });

  it("rejects an unknown student without creating attendance", async () => {
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["CREATE_ATTENDANCE"]),
    } as any);
    vi.spyOn(db, "getStudentByStudentId").mockResolvedValue(undefined);
    const createAttendance = vi.spyOn(db, "createAttendance");
    vi.spyOn(db, "createScanLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    const result = await createCaller().attendance.checkIn({
      studentId: "missing",
      source: "manual",
    });
    expect(result).toMatchObject({
      status: "rejected",
      message: "الطالب غير مسجل",
      attendance: null,
      student: null,
    });
    expect(createAttendance).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("does not allow a scanner-only employee to create attendance", async () => {
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["SCAN_STUDENTS"]),
    } as any);
    await expect(
      createCaller().attendance.selection({ studentId: "S-100" })
    ).rejects.toThrow("Missing permission: CREATE_ATTENDANCE");
    await expect(
      createCaller().attendance.checkIn({
        studentId: "S-100",
        source: "manual",
      })
    ).rejects.toThrow("Missing permission: CREATE_ATTENDANCE");
    vi.restoreAllMocks();
  });

  it("returns the original attendance record for a duplicate check-in", async () => {
    const student = { studentId: "S-100", fullName: "Student Example" };
    const existing = {
      id: 9,
      studentId: "S-100",
      studentName: student.fullName,
      checkInTime: new Date("2026-08-24T08:00:00.000Z"),
      status: "present",
    };
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["CREATE_ATTENDANCE"]),
    } as any);
    vi.spyOn(db, "getStudentByStudentId").mockResolvedValue(student as any);
    vi.spyOn(db, "getAttendanceByStudentAndDate").mockResolvedValue(
      existing as any
    );
    const createAttendance = vi.spyOn(db, "createAttendance");
    vi.spyOn(db, "createScanLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    const result = await createCaller().attendance.checkIn({
      studentId: "S-100",
      source: "camera",
    });
    expect(result).toMatchObject({
      status: "already_registered",
      message: "تم تسجيل الحضور مسبقًا",
      attendance: existing,
    });
    expect(createAttendance).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("converts a database duplicate race into an already-registered response", async () => {
    const student = { studentId: "S-100", fullName: "Student Example" };
    const existing = {
      id: 10,
      studentId: "S-100",
      studentName: student.fullName,
      checkInTime: new Date(),
      status: "present",
    };
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["CREATE_ATTENDANCE"]),
    } as any);
    vi.spyOn(db, "getStudentByStudentId").mockResolvedValue(student as any);
    vi.spyOn(db, "getAttendanceByStudentAndDate")
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(existing as any);
    vi.spyOn(db, "createAttendance").mockRejectedValue({
      code: "ER_DUP_ENTRY",
      message: "Duplicate entry",
    });
    vi.spyOn(db, "createScanLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    const result = await createCaller().attendance.checkIn({
      studentId: "S-100",
      source: "hardware",
    });
    expect(result.status).toBe("already_registered");
    expect(result.attendance).toEqual(existing);
    vi.restoreAllMocks();
  });

  it.each(["camera", "hardware", "manual"] as const)(
    "persists the %s source on a successful attendance check-in",
    async source => {
      const student = {
        studentId: "S-101",
        fullName: "Source Student",
        educationalStage: "إعدادي",
        grade: "الصف الأول الإعدادي",
      };
      vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
        status: "active",
        permissions: JSON.stringify(["CREATE_ATTENDANCE"]),
      } as any);
      vi.spyOn(db, "getStudentByStudentId").mockResolvedValue(student as any);
      vi.spyOn(db, "getAttendanceByStudentAndDate").mockResolvedValue(
        undefined
      );
      vi.spyOn(db, "createAttendance").mockResolvedValue({
        id: 11,
        studentId: student.studentId,
        status: "present",
      } as any);
      vi.spyOn(db, "createScanLog").mockResolvedValue(undefined);
      vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
      const result = await createCaller().attendance.checkIn({
        studentId: student.studentId,
        source,
      });
      expect(result.status).toBe("success");
      expect(db.createAttendance).toHaveBeenCalledWith(
        expect.objectContaining({ device: source })
      );
      vi.restoreAllMocks();
    }
  );

  it("ignores a repeated scan inside the configured cooldown and accepts it at the boundary", () => {
    expect(normalizeStudentId(" EDU-S-100 ")).toBe("S-100");
    const previous = { value: "S-100", at: 10_000 };
    expect(isRapidScanDuplicate(previous, "S-100", 12_999, 3_000)).toBe(true);
    expect(isRapidScanDuplicate(previous, "S-100", 13_000, 3_000)).toBe(false);
    expect(isRapidScanDuplicate(previous, "S-101", 10_100, 3_000)).toBe(false);
  });

  it("maps attendance statistics to the Africa/Cairo calendar day", () => {
    const bounds = cairoDayBounds("2026-08-24");
    const format = new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const localDate = (value: Date) => {
      const parts = format.formatToParts(value);
      const part = (type: string) =>
        parts.find(entry => entry.type === type)?.value;
      return `${part("year")}-${part("month")}-${part("day")}`;
    };
    expect(localDate(bounds.start)).toBe("2026-08-24");
    expect(localDate(bounds.end)).toBe("2026-08-25");
    expect(bounds.end.getTime() - bounds.start.getTime()).toBe(
      24 * 60 * 60 * 1000
    );
  });
});

describe("operational workflow integration", () => {
  it("marks a linked student absent with lesson snapshots and an audit record", async () => {
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["CREATE_ATTENDANCE"]),
    } as any);
    vi.spyOn(educationDb, "isFeatureEnabled").mockResolvedValue(true);
    vi.spyOn(db, "getStudentByStudentId").mockResolvedValue({
      studentId: "S-200",
      fullName: "أحمد محمد علي حسن",
    } as any);
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({
      lesson: {
        id: 12,
        status: "scheduled",
        lessonDate: new Date(),
        endTime: "18:00",
        teacherId: 4,
        courseId: 8,
        section: "أ",
        priceSnapshot: "150.00",
      },
    } as any);
    vi.spyOn(educationDb, "isStudentLinkedToLesson").mockResolvedValue(true);
    vi.spyOn(db, "getAttendanceByStudentAndDate").mockResolvedValue(undefined);
    vi.spyOn(educationDb, "createAttendanceForLesson").mockResolvedValue({
      id: 22,
      studentId: "S-200",
      status: "absent",
      section: "أ",
      priceSnapshot: "150.00",
    } as any);
    const audit = vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    const result = await createCaller().attendance.markAbsent({
      studentId: "S-200",
      lessonId: 12,
      scheduled: false,
    });
    expect(result).toMatchObject({
      status: "absent",
      attendance: { id: 22, status: "absent" },
    });
    expect(educationDb.createAttendanceForLesson).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: "S-200",
        status: "absent",
        lessonId: 12,
        section: "أ",
        priceSnapshot: "150.00",
      }),
      4,
      expect.stringMatching(/^\d{4}-\d{2}$/)
    );
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "MARK_ABSENT",
        entityType: "attendance",
        entityId: "S-200",
      })
    );
    vi.restoreAllMocks();
  });

  it("supports idempotent offline queue resolution with protected permissions and audit", async () => {
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["SYNC_OFFLINE_ATTENDANCE"]),
    } as any);
    vi.spyOn(db, "enqueueOfflineSync").mockResolvedValue({
      idempotencyKey: "offline-200",
      status: "pending",
      payload: "{}",
    } as any);
    vi.spyOn(db, "listPendingOfflineSync").mockResolvedValue([
      { idempotencyKey: "offline-200", status: "pending" },
    ] as any);
    vi.spyOn(db, "markOfflineSync").mockResolvedValue({
      idempotencyKey: "offline-200",
      status: "synced",
    } as any);
    const audit = vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    const caller = createCaller();
    await expect(
      caller.offlineSync.enqueue({
        idempotencyKey: "offline-200",
        payload: { studentId: "S-200", source: "hardware" },
      })
    ).resolves.toMatchObject({ status: "pending" });
    await expect(
      caller.offlineSync.pending({ limit: 10 })
    ).resolves.toHaveLength(1);
    await expect(
      caller.offlineSync.resolve({
        idempotencyKey: "offline-200",
        status: "synced",
      })
    ).resolves.toMatchObject({ status: "synced" });
    expect(audit).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
});

describe("employee management permissions and branches", () => {
  it("rejects assigning a disabled feature permission before persistence", async () => {
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["CREATE_EMPLOYEES"]),
    } as any);
    vi.spyOn(db, "listOrganizationIdsForUser").mockResolvedValue([]);
    vi.spyOn(db, "isPlatformFeatureEnabled").mockResolvedValue(false);
    const upsert = vi.spyOn(db, "upsertUser");
    await expect(
      createCaller().employees.create({
        name: "أحمد محمد علي حسن",
        username: "new.staff",
        email: "",
        phone: "",
        password: "StrongPass1",
        role: "staff",
        permissions: ["CREATE_STUDENT"],
        status: "active",
        branchIds: [],
      })
    ).rejects.toThrow("FEATURE_NOT_ENABLED");
    expect(upsert).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("updates permissions and replaces branch access without passing branchIds to employee columns", async () => {
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["VIEW_EMPLOYEES", "EDIT_EMPLOYEES"]),
    } as any);
    vi.spyOn(db, "listEmployees").mockResolvedValue([
      {
        id: 7,
        userId: 99,
        username: "manager.one",
        name: "مدير الفرع الأول",
        phone: null,
        role: "manager",
        permissions: JSON.stringify(["VIEW_EMPLOYEES"]),
        status: "active",
        branchIds: [1],
      },
    ] as any);
    vi.spyOn(educationDb, "getDuplicateRules").mockResolvedValue({
      enforceEmployeePhoneUnique: false,
    } as any);
    const update = vi
      .spyOn(db, "updateEmployee")
      .mockResolvedValue({ id: 7, role: "manager", status: "active" } as any);
    const replaceBranches = vi
      .spyOn(db, "replaceEmployeeBranchAccess")
      .mockResolvedValue([2, 3]);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    await expect(
      createCaller().employees.update({
        id: 7,
        role: "manager",
        permissions: ["VIEW_TEACHERS"],
        branchIds: [2, 3],
      })
    ).resolves.toMatchObject({ id: 7 });
    expect(update).toHaveBeenCalledWith(
      7,
      expect.not.objectContaining({ branchIds: expect.anything() })
    );
    expect(replaceBranches).toHaveBeenCalledWith(7, [2, 3]);
    vi.restoreAllMocks();
  });
});

it("persists an edited employee name on the linked user account", async () => {
  vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
    status: "active",
    permissions: JSON.stringify(["EDIT_EMPLOYEES"]),
  } as any);
  vi.spyOn(db, "listEmployees").mockResolvedValue([
    {
      id: 8,
      userId: 100,
      username: "manager.two",
      name: "أحمد محمد علي حسن",
      phone: null,
      role: "manager",
      permissions: JSON.stringify(["EDIT_EMPLOYEES"]),
      status: "active",
      branchIds: [],
    },
  ] as any);
  const updateUser = vi
    .spyOn(db, "updateUserById")
    .mockResolvedValue(undefined);
  vi.spyOn(educationDb, "getDuplicateRules").mockResolvedValue({
    enforceEmployeePhoneUnique: false,
  } as any);
  const update = vi
    .spyOn(db, "updateEmployee")
    .mockResolvedValue({ id: 8, role: "manager" } as any);
  vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
  await expect(
    createCaller().employees.update({ id: 8, name: "محمد أحمد علي حسن" })
  ).resolves.toMatchObject({ id: 8 });
  expect(updateUser).toHaveBeenCalledWith(100, { name: "محمد أحمد علي حسن" });
  expect(update).toHaveBeenCalledWith(
    8,
    expect.not.objectContaining({ name: expect.anything() })
  );
  vi.restoreAllMocks();
});

describe("lesson attendance window", () => {
  it("rejects a lesson attendance request outside the lesson date", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-24T15:00:00.000Z"));
    vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
      status: "active",
      permissions: JSON.stringify(["CREATE_ATTENDANCE"]),
    } as any);
    vi.spyOn(db, "getStudentByStudentId").mockResolvedValue({
      studentId: "S-500",
      fullName: "طالب اختبار",
      registrationStatus: "active",
    } as any);
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({
      lesson: {
        id: 50,
        branchId: null,
        status: "scheduled",
        lessonDate: new Date("2026-08-25T00:00:00.000Z"),
        startTime: "17:00",
        endTime: "18:00",
        teacherId: 2,
        courseId: 3,
      },
    } as any);
    vi.spyOn(educationDb, "isStudentLinkedToLesson").mockResolvedValue(true);
    await expect(
      createCaller().attendance.checkIn({
        studentId: "S-500",
        lessonId: 50,
        source: "manual",
        teacherId: 2,
        courseId: 3,
      })
    ).rejects.toThrow("خارج تاريخها");
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
});

it("auto-selects the only open lesson during student check-in", async () => {
  const student = {
    studentId: "S-AUTO",
    fullName: "أحمد محمد علي حسن",
    registrationStatus: "active",
  };
  const lesson = {
    id: 21,
    branchId: null,
    status: "scheduled",
    lessonDate: new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
    startTime: "00:00",
    endTime: "23:59",
    teacherId: 4,
    courseId: 8,
    section: "أ",
    groupName: "المجموعة الأولى",
    roomId: 2,
    priceSnapshot: "150.00",
  };
  vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue({
    status: "active",
    permissions: JSON.stringify(["CREATE_ATTENDANCE"]),
  } as any);
  vi.spyOn(db, "getStudentByStudentId").mockResolvedValue(student as any);
  vi.spyOn(educationDb, "listOpenLessonsForStudent").mockResolvedValue([
    {
      lesson,
      teacher: { fullName: "مدرس الاختبار" },
      course: { name: "رياضيات" },
    },
  ] as any);
  vi.spyOn(educationDb, "getLesson").mockResolvedValue({ lesson } as any);
  vi.spyOn(educationDb, "isStudentLinkedToLesson").mockResolvedValue(true);
  vi.spyOn(db, "getAttendanceByStudentAndDate").mockResolvedValue(undefined);
  vi.spyOn(educationDb, "createAttendanceForLesson").mockResolvedValue({
    id: 91,
    lessonId: 21,
    studentId: student.studentId,
    status: "late",
  } as any);
  vi.spyOn(db, "createScanLog").mockResolvedValue(undefined);
  vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
  const result = await createCaller().attendance.checkIn({
    studentId: student.studentId,
    source: "manual",
  });
  expect(result.status).toBe("success");
  expect(educationDb.listOpenLessonsForStudent).toHaveBeenCalledWith(
    student.studentId,
    expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)
  );
  expect(educationDb.createAttendanceForLesson).toHaveBeenCalledWith(
    expect.objectContaining({
      lessonId: 21,
      roomId: 2,
      groupName: "المجموعة الأولى",
    }),
    4,
    expect.stringMatching(/^\d{4}-\d{2}$/)
  );
  vi.restoreAllMocks();
});

describe("employee password administration lifecycle", () => {
  it("resets a password, revokes sessions, forces first-login change, and returns no hash", async () => {
    const employee = {
      id: 14,
      userId: 140,
      username: "ahmed123",
      sessionVersion: 3,
      status: "locked",
      passwordHash: hashPassword("OldPass1!"),
    } as any;
    vi.spyOn(db, "getEmployeeById").mockResolvedValue(employee);
    const updateEmployee = vi
      .spyOn(db, "updateEmployee")
      .mockResolvedValue({ ...employee, mustChangePassword: true } as any);
    const revokeSessions = vi
      .spyOn(db, "revokeEmployeeSessions")
      .mockResolvedValue(undefined);
    const updateUser = vi
      .spyOn(db, "updateUserById")
      .mockResolvedValue(undefined);
    const audit = vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);

    const result = await createCaller("admin").employees.resetPassword({
      id: 14,
    });

    expect(result.temporaryPassword).toHaveLength(16);
    expect(result.employee).not.toHaveProperty("passwordHash");
    expect(updateEmployee).toHaveBeenCalledWith(
      14,
      expect.objectContaining({ mustChangePassword: true, status: "active" })
    );
    expect(revokeSessions).toHaveBeenCalledWith(14);
    expect(updateUser).toHaveBeenCalledWith(140, { accountStatus: "active" });
    expect(audit).toHaveBeenCalled();
    expect(JSON.stringify(audit.mock.calls)).not.toContain(
      result.temporaryPassword
    );
    vi.restoreAllMocks();
  });

  it("forces a password change and unlocks an account through audited actions", async () => {
    vi.spyOn(db, "getEmployeeById").mockResolvedValue({
      id: 15,
      userId: 150,
      username: "locked.user",
      status: "locked",
      sessionVersion: 1,
      passwordHash: hashPassword("OldPass1!"),
    } as any);
    const updateLoginState = vi
      .spyOn(db, "updateEmployeeLoginState")
      .mockResolvedValue({
        id: 15,
        mustChangePassword: true,
        status: "active",
      } as any);
    const audit = vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    vi.spyOn(db, "updateUserById").mockResolvedValue(undefined);

    await expect(
      createCaller("admin").employees.forcePasswordChange({ id: 15 })
    ).resolves.toMatchObject({ mustChangePassword: true });
    await expect(
      createCaller("admin").employees.unlock({ id: 15 })
    ).resolves.toMatchObject({ status: "active" });
    expect(updateLoginState).toHaveBeenCalledWith(
      15,
      expect.objectContaining({ mustChangePassword: true })
    );
    expect(updateLoginState).toHaveBeenCalledWith(
      15,
      expect.objectContaining({ status: "active", lockedUntil: null })
    );
    expect(audit).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
});
