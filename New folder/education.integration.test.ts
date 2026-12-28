import { describe, expect, it, vi } from "vitest";
import { educationRouter } from "./education";
import * as coreDb from "./db";
import * as educationDb from "./educationDb";
import type { TrpcContext } from "./_core/context";

type User = NonNullable<TrpcContext["user"]>;
function caller(role: User["role"] = "admin") {
  const ctx: TrpcContext = {
    user: {
      id: 7,
      openId: `${role}-integration`,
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
  return educationRouter.createCaller(ctx);
}

describe("education API contract integration", () => {
  it("returns branch-filtered rooms through the protected route", async () => {
    vi.spyOn(coreDb, "listBranches").mockResolvedValue([
      { id: 3, name: "فرع وسط البلد" },
    ] as any);
    vi.spyOn(educationDb, "listRooms").mockResolvedValue([
      { id: 9, branchId: 3, name: "قاعة 1", capacity: 20 },
    ] as any);
    await expect(caller().branches.list()).resolves.toEqual([
      { id: 3, name: "فرع وسط البلد" },
    ]);
    await expect(caller().rooms.list({ branchId: 3 })).resolves.toEqual([
      { id: 9, branchId: 3, name: "قاعة 1", capacity: 20 },
    ]);
    vi.restoreAllMocks();
  });

  it("returns only eligible students through the protected enrollment route", async () => {
    vi.spyOn(coreDb, "listEligibleStudentsForLesson").mockResolvedValue([
      { studentId: "S-1", fullName: "طالب نشط" },
    ] as any);
    await expect(
      caller().lessons.eligibleStudents({ lessonId: 4 })
    ).resolves.toEqual([{ studentId: "S-1", fullName: "طالب نشط" }]);
    vi.restoreAllMocks();
  });

  it("rejects branch-room mismatch before scheduling conflict lookup", async () => {
    vi.spyOn(coreDb, "getRoom").mockResolvedValue({
      id: 9,
      branchId: 2,
    } as any);
    const conflict = vi.spyOn(educationDb, "findLessonConflict");
    await expect(
      caller().lessons.create({
        teacherId: 1,
        courseId: 1,
        lessonDate: "2026-08-25",
        startTime: "10:00",
        endTime: "11:00",
        educationalStage: "ثانوي",
        grade: "الصف الأول الثانوي",
        branchId: 3,
        roomId: 9,
        status: "scheduled",
      })
    ).rejects.toThrow("القاعة لا تتبع الفرع المحدد");
    expect(conflict).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

it("reads configurable academic options through the protected route", async () => {
  vi.spyOn(educationDb, "listAcademicOptions").mockResolvedValue([
    {
      id: 1,
      category: "stage",
      parentKey: null,
      optionKey: "secondary",
      label: "ثانوي",
      active: true,
      sortOrder: 1,
    },
  ] as any);
  await expect(
    caller().academicOptions.list({ category: "stage" })
  ).resolves.toMatchObject([{ optionKey: "secondary", label: "ثانوي" }]);
  vi.restoreAllMocks();
});

it("updates duplicate rules only through the protected settings permission", async () => {
  vi.spyOn(educationDb, "getDuplicateRules").mockResolvedValue(undefined);
  vi.spyOn(educationDb, "upsertDuplicateRules").mockResolvedValue({
    policyKey: "DEFAULT",
    enforceAccountEmailUnique: true,
    enforceEmployeePhoneUnique: true,
    enforceTeacherEmailUnique: false,
    enforceTeacherPhoneUnique: false,
  } as any);
  vi.spyOn(coreDb, "createAuditLog").mockResolvedValue(undefined);
  await expect(
    caller().duplicateRules.upsert({
      policyKey: "DEFAULT",
      enforceAccountEmailUnique: true,
      enforceEmployeePhoneUnique: true,
      enforceTeacherEmailUnique: false,
      enforceTeacherPhoneUnique: false,
    })
  ).resolves.toMatchObject({ enforceEmployeePhoneUnique: true });
  await expect(caller("user").duplicateRules.list()).rejects.toThrow();
  vi.restoreAllMocks();
});

it("persists a normalized teacher update and records its audit event", async () => {
  vi.spyOn(educationDb, "getTeacher").mockResolvedValue({
    id: 7,
    fullName: "قديم",
    email: "old@example.com",
    accountStatus: "active",
  } as any);
  vi.spyOn(educationDb, "getDuplicateRules").mockResolvedValue(undefined);
  vi.spyOn(educationDb, "updateTeacher").mockResolvedValue({
    id: 7,
    fullName: "أحمد محمد علي حسن",
    email: "teacher@example.com",
  } as any);
  const audit = vi.spyOn(coreDb, "createAuditLog").mockResolvedValue(undefined);
  await expect(
    caller().teachers.update({
      id: 7,
      fullName: "  أحمد محمد علي حسن  ",
      email: " TEACHER@EXAMPLE.COM ",
    })
  ).resolves.toMatchObject({
    id: 7,
    fullName: "أحمد محمد علي حسن",
    email: "teacher@example.com",
  });
  expect(educationDb.updateTeacher).toHaveBeenCalledWith(
    7,
    expect.objectContaining({
      fullName: "أحمد محمد علي حسن",
      email: "teacher@example.com",
    })
  );
  expect(audit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "UPDATE_TEACHER",
      entityType: "teacher",
      entityId: "7",
    })
  );
  vi.restoreAllMocks();
});

it("routes lesson cancellation through the transactional quota rollback helper", async () => {
  vi.spyOn(educationDb, "getLesson").mockResolvedValue({
    lesson: { id: 4, status: "scheduled" },
  } as any);
  vi.spyOn(educationDb, "cancelLessonAndRestoreQuota").mockResolvedValue({
    lesson: { id: 4, status: "cancelled" },
  } as any);
  const audit = vi.spyOn(coreDb, "createAuditLog").mockResolvedValue(undefined);
  await expect(
    caller().lessons.update({
      id: 4,
      status: "cancelled",
      cancellationReason: "إلغاء إداري",
    })
  ).resolves.toMatchObject({ lesson: { status: "cancelled" } });
  expect(educationDb.cancelLessonAndRestoreQuota).toHaveBeenCalledWith(
    4,
    expect.stringMatching(/^\d{4}-\d{2}$/),
    expect.objectContaining({ status: "cancelled" })
  );
  expect(audit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "UPDATE_LESSON",
      entityType: "lesson",
      entityId: "4",
    })
  );
  vi.restoreAllMocks();
});

it("creates a detailed teacher profile and initializes its monthly quota", async () => {
  vi.spyOn(educationDb, "getDuplicateRules").mockResolvedValue(undefined);
  const createTeacher = vi
    .spyOn(educationDb, "createTeacher")
    .mockResolvedValue({
      id: 19,
      fullName: "أحمد محمد علي حسن",
      profilePhoto: "https://example.com/teacher.png",
      accountStatus: "active",
      defaultLessonPrice: "180.00",
    } as any);
  const quota = vi.spyOn(educationDb, "upsertTeacherQuota").mockResolvedValue({
    teacherId: 19,
    monthlyLimit: 24,
    extraLessons: 3,
  } as any);
  vi.spyOn(coreDb, "createAuditLog").mockResolvedValue(undefined);
  await expect(
    caller().teachers.create({
      fullName: "أحمد محمد علي حسن",
      username: "ahmed.teacher",
      profilePhoto: "https://example.com/teacher.png",
      accountStatus: "active",
      defaultLessonPrice: "180.00",
      monthlyLessonLimit: 24,
      extraLessons: 3,
    })
  ).resolves.toMatchObject({ id: 19, accountStatus: "active" });
  expect(createTeacher).toHaveBeenCalledWith(
    expect.objectContaining({
      profilePhoto: "https://example.com/teacher.png",
      accountStatus: "active",
      defaultLessonPrice: "180.00",
    })
  );
  expect(quota).toHaveBeenCalledWith(
    expect.objectContaining({
      teacherId: 19,
      monthlyLimit: 24,
      extraLessons: 3,
      usedLessons: 0,
    })
  );
  vi.restoreAllMocks();
});

describe("lesson roster integration", () => {
  it("returns a branch-protected roster with attendance rows", async () => {
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({
      lesson: { id: 4, branchId: 3 },
    } as any);
    const roster = [
      {
        enrollment: { id: 1, lessonId: 4, studentId: "S-1" },
        student: { studentId: "S-1", fullName: "طالب نشط" },
        attendance: { status: "present", checkInTime: new Date() },
      },
    ];
    vi.spyOn(educationDb, "listLessonRoster").mockResolvedValue(roster as any);
    await expect(caller().lessons.roster({ lessonId: 4 })).resolves.toEqual(
      roster
    );
    vi.restoreAllMocks();
  });

  it("validates active students before bulk enrollment and records the operation", async () => {
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({
      lesson: { id: 4, branchId: 3 },
    } as any);
    vi.spyOn(coreDb, "getStudentByStudentId").mockResolvedValue({
      studentId: "S-1",
      registrationStatus: "active",
    } as any);
    const addStudents = vi
      .spyOn(educationDb, "addStudentsToLesson")
      .mockResolvedValue([] as any);
    vi.spyOn(coreDb, "createAuditLog").mockResolvedValue(undefined);
    await expect(
      caller().lessons.addStudents({ lessonId: 4, studentIds: ["S-1", "S-1"] })
    ).resolves.toEqual([]);
    expect(addStudents).toHaveBeenCalledWith(4, ["S-1"]);
    vi.restoreAllMocks();
  });

  it("removes an enrolled student through the branch-protected mutation", async () => {
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({
      lesson: { id: 4, branchId: 3 },
    } as any);
    const removeStudent = vi
      .spyOn(educationDb, "removeStudentFromLesson")
      .mockResolvedValue({ lessonId: 4, studentId: "S-1" });
    vi.spyOn(coreDb, "createAuditLog").mockResolvedValue(undefined);
    await expect(
      caller().lessons.removeStudent({ lessonId: 4, studentId: "S-1" })
    ).resolves.toEqual({ lessonId: 4, studentId: "S-1" });
    expect(removeStudent).toHaveBeenCalledWith(4, "S-1");
    vi.restoreAllMocks();
  });
});

describe("lesson capacity rules", () => {
  it("rejects enrollment when a lesson reaches its maximum capacity", async () => {
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({
      lesson: { id: 8, branchId: 3, maxStudents: 1 },
    } as any);
    vi.spyOn(educationDb, "listLessonRoster").mockResolvedValue([
      { student: { studentId: "S-1" } },
    ] as any);
    vi.spyOn(coreDb, "getStudentByStudentId").mockResolvedValue({
      studentId: "S-2",
      registrationStatus: "active",
    } as any);
    await expect(
      caller().lessons.addStudent({ lessonId: 8, studentId: "S-2" })
    ).rejects.toThrow("السعة القصوى");
    vi.restoreAllMocks();
  });
});

describe("lesson academic classification", () => {
  it("updates the full academic classification through the protected API", async () => {
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({
      lesson: {
        id: 12,
        branchId: null,
        educationalStage: "ثانوي",
        grade: "الأول",
      },
    } as any);
    vi.spyOn(educationDb, "isAcademicOptionConfigured").mockResolvedValue(true);
    const update = vi.spyOn(educationDb, "updateLesson").mockResolvedValue({
      lesson: {
        id: 12,
        educationalStage: "ثانوي",
        grade: "الثاني الثانوي",
        educationSystem: "مصري",
        academicTrack: "علمي",
        section: "أ",
      },
    } as any);
    vi.spyOn(coreDb, "createAuditLog").mockResolvedValue(undefined);

    await expect(
      caller().lessons.update({
        id: 12,
        educationalStage: "ثانوي",
        grade: "الثاني الثانوي",
        educationSystem: "مصري",
        academicTrack: "علمي",
        section: "أ",
      })
    ).resolves.toMatchObject({
      lesson: {
        educationalStage: "ثانوي",
        grade: "الثاني الثانوي",
        section: "أ",
      },
    });
    expect(update).toHaveBeenCalledWith(12, {
      educationalStage: "ثانوي",
      grade: "الثاني الثانوي",
      educationSystem: "مصري",
      academicTrack: "علمي",
      section: "أ",
    });
    vi.restoreAllMocks();
  });

  it("rejects an academic field that is not configured", async () => {
    vi.spyOn(educationDb, "getLesson").mockResolvedValue({
      lesson: { id: 13, branchId: null },
    } as any);
    vi.spyOn(educationDb, "isAcademicOptionConfigured").mockResolvedValue(
      false
    );

    await expect(
      caller().lessons.update({ id: 13, section: "غير موجودة" })
    ).rejects.toThrow("الشعبة المحددة غير موجودة في الإعدادات");
    vi.restoreAllMocks();
  });
});
