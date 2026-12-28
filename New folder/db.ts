import { and, asc, count, desc, eq, gte, like, lt, or, sql } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertAttendance,
  InsertUser,
  attendance,
  users,
  students,
  employees,
  auditLogs,
  scanLogs,
  InsertStudent,
  InsertEmployee,
  platformFeatures,
  platformFeatureAccess,
  platformFeatureDependencies,
  platformModules,
  platformAuditLogs,
  attendanceDevices,
  lessonStudents,
  employeeBranches,
  organizations,
  branches,
  rooms,
  subscriptionPlans,
  discountCodes,
  offers,
  offerRules,
  offerTeacherTiers,
  offerUsage,
  payments,
  studentSubscriptions,
  subscriptionSelections,
  duplicateRules,
  offlineSyncQueue,
  loginHistory,
  activeSessions,
  studentQrTokens,
  attendanceSessions,
  centerEntries,
  qrScanLogs,
  attendanceNotifications,
  teachers,
  courses,
  lessons,
  teacherAssignments,
  teacherSchedules,
  type InsertPlatformFeature,
  type InsertPlatformFeatureAccess,
  type InsertOrganization,
  type InsertBranch,
  type InsertRoom,
  type InsertSubscriptionPlan,
  type InsertDiscountCode,
  type InsertPayment,
  type InsertStudentSubscription,
  type InsertAttendanceDevice,
  type InsertLoginHistory,
  type InsertActiveSession,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "platform_owner";
      updateSet.role = "platform_owner";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function updateUserById(
  userId: number,
  data: Partial<Pick<InsertUser, "name" | "email" | "accountStatus">>
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(users)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function getUserByUsername(username: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function setUserCredentials(
  userId: number,
  data: { username?: string; passwordHash?: string; sessionVersion?: number }
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(users)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// Student queries
export async function getStudentByStudentId(studentId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(students)
    .where(eq(students.studentId, studentId))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function upsertStudent(data: InsertStudent) {
  const db = await getDb();
  if (!db) return;
  await db
    .insert(students)
    .values(data)
    .onDuplicateKeyUpdate({
      set: {
        fullName: data.fullName,
        phone: data.phone,
        parentPhone: data.parentPhone,
        email: data.email,
        grade: data.grade,
        class: data.class,
        group: data.group,
        teacher: data.teacher,
        birthDate: data.birthDate,
        address: data.address,
        profilePhoto: data.profilePhoto,
        subscriptionStatus: data.subscriptionStatus,
        subscriptionExpiry: data.subscriptionExpiry,
        remainingBalance: data.remainingBalance,
        updatedAt: new Date(),
      },
    });
}

// Student management
export async function findDuplicateAccountEmail(
  email: string,
  excludeUserId?: number
) {
  const db = await getDb();
  if (!db || !email) return undefined;
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.email, email.trim().toLowerCase()),
        excludeUserId ? sql`${users.id} <> ${excludeUserId}` : undefined
      )
    )
    .limit(1);
  return rows[0];
}

export async function findDuplicateEmployeePhone(
  phone: string,
  excludeEmployeeId?: number
) {
  const db = await getDb();
  if (!db || !phone) return undefined;
  const rows = await db
    .select({ id: employees.id })
    .from(employees)
    .where(
      and(
        eq(employees.phone, phone.trim()),
        excludeEmployeeId
          ? sql`${employees.id} <> ${excludeEmployeeId}`
          : undefined
      )
    )
    .limit(1);
  return rows[0];
}

export async function findDuplicateTeacherContact(
  field: "email" | "phone",
  value: string,
  excludeTeacherId?: number
) {
  const db = await getDb();
  if (!db || !value) return undefined;
  const normalized =
    field === "email" ? value.trim().toLowerCase() : value.trim();
  const rows = await db
    .select({ id: teachers.id })
    .from(teachers)
    .where(
      and(
        field === "email"
          ? eq(teachers.email, normalized)
          : eq(teachers.phone, normalized),
        excludeTeacherId
          ? sql`${teachers.id} <> ${excludeTeacherId}`
          : undefined
      )
    )
    .limit(1);
  return rows[0];
}

export async function createStudent(data: InsertStudent) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(students).values(data);
  return getStudentByStudentId(data.studentId);
}

export async function searchStudents(search: string, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  const value = `%${search}%`;
  return db
    .select()
    .from(students)
    .where(
      or(
        like(students.studentId, value),
        like(students.fullName, value),
        like(students.phone, value),
        like(students.parentPhone, value)
      )
    )
    .limit(limit);
}

export function filterEligibleStudents<
  T extends { studentId: string; registrationStatus: string },
>(active: T[], linkedStudentIds: Iterable<string>) {
  const linkedIds = new Set(linkedStudentIds);
  return active.filter(
    student =>
      student.registrationStatus === "active" &&
      !linkedIds.has(student.studentId)
  );
}

export async function listEligibleStudentsForLesson(
  lessonId: number,
  limit = 100
) {
  const db = await getDb();
  if (!db) return [];
  const active = await db
    .select()
    .from(students)
    .where(eq(students.registrationStatus, "active"))
    .limit(limit);
  const linked = await db
    .select({ studentId: lessonStudents.studentId })
    .from(lessonStudents)
    .where(eq(lessonStudents.lessonId, lessonId));
  return filterEligibleStudents(
    active,
    linked.map(row => row.studentId)
  );
}

export async function listStudents(limit = 50, offset = 0) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(students).limit(limit).offset(offset);
}

export async function updateStudentById(
  studentId: string,
  data: Partial<InsertStudent>
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(students)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(students.studentId, studentId));
  return getStudentByStudentId(studentId);
}

export async function deleteStudentById(studentId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.delete(students).where(eq(students.studentId, studentId));
}

// Employee and audit helpers
export async function getEmployeeByUsername(username: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(employees)
    .where(eq(employees.username, username))
    .limit(1);
  return rows[0];
}

export async function updateEmployeeLoginState(
  employeeId: number,
  data: Partial<
    Pick<
      InsertEmployee,
      | "failedLoginAttempts"
      | "lockedUntil"
      | "status"
      | "lastLoginAt"
      | "mustChangePassword"
      | "passwordChangedAt"
      | "sessionVersion"
    >
  >
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(employees)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(employees.id, employeeId));
  return getEmployeeByUserId((await getEmployeeById(employeeId))?.userId || 0);
}

export async function getEmployeeById(employeeId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  return rows[0];
}

export async function createLoginHistory(data: InsertLoginHistory) {
  const db = await getDb();
  if (!db) return;
  await db.insert(loginHistory).values(data);
}

export async function listEmployeeLoginHistory(employeeId: number, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(loginHistory)
    .where(eq(loginHistory.employeeId, employeeId))
    .orderBy(desc(loginHistory.createdAt))
    .limit(limit);
}

export async function createActiveEmployeeSession(data: InsertActiveSession) {
  const db = await getDb();
  if (!db) return;
  await db.insert(activeSessions).values(data);
}

export async function listActiveEmployeeSessions(employeeId: number) {
  const db = await getDb();
  if (!db) return [];
  const now = new Date();
  return db
    .select()
    .from(activeSessions)
    .where(
      and(
        eq(activeSessions.employeeId, employeeId),
        sql`${activeSessions.revokedAt} IS NULL`,
        gte(activeSessions.expiresAt, now)
      )
    )
    .orderBy(desc(activeSessions.lastSeenAt));
}

export async function revokeEmployeeSessions(employeeId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  const now = new Date();
  await db
    .update(activeSessions)
    .set({ revokedAt: now })
    .where(
      and(
        eq(activeSessions.employeeId, employeeId),
        sql`${activeSessions.revokedAt} IS NULL`
      )
    );
  const employee = await getEmployeeById(employeeId);
  if (employee)
    await db
      .update(employees)
      .set({ sessionVersion: employee.sessionVersion + 1, updatedAt: now })
      .where(eq(employees.id, employeeId));
}

export async function employeeHasBranchAccess(
  employeeId: number,
  branchId: number
) {
  const db = await getDb();
  if (!db) return false;
  const rows = await db
    .select({ id: employeeBranches.id })
    .from(employeeBranches)
    .where(
      and(
        eq(employeeBranches.employeeId, employeeId),
        eq(employeeBranches.branchId, branchId)
      )
    )
    .limit(1);
  return Boolean(rows[0]);
}

export async function getOrganizationIdByBranchId(branchId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select({ organizationId: branches.organizationId })
    .from(branches)
    .where(eq(branches.id, branchId))
    .limit(1);
  return rows[0]?.organizationId;
}

export async function listOrganizationIdsForUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const employee = await getEmployeeByUserId(userId);
  if (!employee) return [];
  const rows = await db
    .select({ organizationId: branches.organizationId })
    .from(employeeBranches)
    .innerJoin(branches, eq(employeeBranches.branchId, branches.id))
    .where(eq(employeeBranches.employeeId, employee.id));
  return Array.from(new Set(rows.map(row => row.organizationId)));
}

export async function listEmployeeBranchIds(employeeId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({ branchId: employeeBranches.branchId })
    .from(employeeBranches)
    .where(eq(employeeBranches.employeeId, employeeId));
  return rows.map(row => row.branchId);
}

export async function replaceEmployeeBranchAccess(
  employeeId: number,
  branchIds: number[]
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.transaction(async tx => {
    await tx
      .delete(employeeBranches)
      .where(eq(employeeBranches.employeeId, employeeId));
    if (branchIds.length)
      await tx
        .insert(employeeBranches)
        .values(branchIds.map(branchId => ({ employeeId, branchId })));
  });
  return listEmployeeBranchIds(employeeId);
}

export async function getEmployeeByUserId(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(employees)
    .where(eq(employees.userId, userId))
    .limit(1);
  return result[0];
}

export async function listEmployees() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      id: employees.id,
      userId: employees.userId,
      name: users.name,
      email: users.email,
      username: employees.username,
      phone: employees.phone,
      role: employees.role,
      permissions: employees.permissions,
      status: employees.status,
      mustChangePassword: employees.mustChangePassword,
      lastLoginAt: employees.lastLoginAt,
      passwordChangedAt: employees.passwordChangedAt,
      createdAt: employees.createdAt,
      updatedAt: employees.updatedAt,
    })
    .from(employees)
    .innerJoin(users, eq(users.id, employees.userId));
  return Promise.all(
    rows.map(async row => ({
      ...row,
      branchIds: await listEmployeeBranchIds(row.id),
    }))
  );
}

export async function createEmployee(data: InsertEmployee) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(employees).values(data);
  return getEmployeeByUsername(data.username);
}

export async function updateEmployee(
  employeeId: number,
  data: Partial<InsertEmployee>
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(employees)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(employees.id, employeeId));
  const result = await db
    .select()
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  return result[0];
}

export async function deleteEmployee(employeeId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.delete(employees).where(eq(employees.id, employeeId));
}

export async function enqueueOfflineSync(data: {
  idempotencyKey: string;
  payload: unknown;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .insert(offlineSyncQueue)
    .values({
      idempotencyKey: data.idempotencyKey,
      payload: JSON.stringify(data.payload),
      status: "pending",
      attempts: 0,
    })
    .onDuplicateKeyUpdate({
      set: {
        payload: JSON.stringify(data.payload),
        status: "pending",
        lastError: null,
        updatedAt: new Date(),
      },
    });
  const rows = await db
    .select()
    .from(offlineSyncQueue)
    .where(eq(offlineSyncQueue.idempotencyKey, data.idempotencyKey))
    .limit(1);
  return rows[0];
}

export async function listPendingOfflineSync(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(offlineSyncQueue)
    .where(eq(offlineSyncQueue.status, "pending"))
    .orderBy(asc(offlineSyncQueue.createdAt))
    .limit(limit);
}

export async function markOfflineSync(
  idempotencyKey: string,
  status: "synced" | "failed",
  lastError?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(offlineSyncQueue)
    .set({
      status,
      attempts: sql`${offlineSyncQueue.attempts} + 1`,
      lastError: lastError ?? null,
      updatedAt: new Date(),
    })
    .where(eq(offlineSyncQueue.idempotencyKey, idempotencyKey));
  const rows = await db
    .select()
    .from(offlineSyncQueue)
    .where(eq(offlineSyncQueue.idempotencyKey, idempotencyKey))
    .limit(1);
  return rows[0];
}

export async function createAuditLog(
  data: import("../drizzle/schema").InsertAuditLog
) {
  const db = await getDb();
  if (!db) return;
  await db.insert(auditLogs).values(data);
}

export async function listAuditLogs(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}

function attendanceDateValue(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

export async function getAttendanceByStudentAndDate(
  studentId: string,
  date: Date,
  lessonId?: number
) {
  const db = await getDb();
  if (!db) return undefined;
  const attendanceKey = `${studentId}:${date.toISOString().slice(0, 10)}:${lessonId ?? "general"}`;
  const result = await db
    .select()
    .from(attendance)
    .where(eq(attendance.attendanceKey, attendanceKey))
    .limit(1);
  return result[0];
}

export async function createAttendance(data: InsertAttendance) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(attendance).values(data);
  return getAttendanceByStudentAndDate(
    data.studentId,
    data.date,
    data.lessonId ?? undefined
  );
}

export async function createScanLog(data: typeof scanLogs.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  await db.insert(scanLogs).values(data);
}

export type AttendanceFilters = {
  date?: string;
  studentId?: string;
  search?: string;
  grade?: string;
  status?: "present" | "absent" | "late" | "excused";
  limit: number;
  offset: number;
};

function attendanceWhere(filters: Omit<AttendanceFilters, "limit" | "offset">) {
  const conditions = [];
  if (filters.date)
    conditions.push(eq(attendance.date, attendanceDateValue(filters.date)));
  if (filters.studentId)
    conditions.push(eq(attendance.studentId, filters.studentId));
  if (filters.status) conditions.push(eq(attendance.status, filters.status));
  if (filters.grade) conditions.push(eq(students.grade, filters.grade));
  if (filters.search) {
    const value = `%${filters.search}%`;
    conditions.push(
      or(like(attendance.studentId, value), like(attendance.studentName, value))
    );
  }
  return conditions.length ? and(...conditions) : undefined;
}

export const attendanceListProjection = {
  id: attendance.id,
  studentId: attendance.studentId,
  studentName: attendance.studentName,
  date: attendance.date,
  day: attendance.day,
  checkInTime: attendance.checkInTime,
  status: attendance.status,
  grade: students.grade,
  section: attendance.section,
  priceSnapshot: attendance.priceSnapshot,
  operator: attendance.operator,
  createdAt: attendance.createdAt,
};

export async function listAttendance(filters: AttendanceFilters) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select(attendanceListProjection)
    .from(attendance)
    .leftJoin(students, eq(attendance.studentId, students.studentId))
    .where(attendanceWhere(filters))
    .orderBy(desc(attendance.checkInTime))
    .limit(filters.limit)
    .offset(filters.offset);
}

export async function countAttendance(
  filters: Omit<AttendanceFilters, "limit" | "offset">
) {
  const db = await getDb();
  if (!db) return 0;
  const result = await db
    .select({ value: count() })
    .from(attendance)
    .leftJoin(students, eq(attendance.studentId, students.studentId))
    .where(attendanceWhere(filters));
  return Number(result[0]?.value ?? 0);
}

export async function getAttendanceStats(
  date: string,
  dayStart: Date,
  dayEnd: Date
) {
  const db = await getDb();
  if (!db)
    return {
      date,
      present: 0,
      late: 0,
      excused: 0,
      rejectedAttempts: 0,
      activeStudents: 0,
      totalStudents: 0,
      absent: 0,
      attendancePercentage: 0,
    };
  const [
    present,
    late,
    excused,
    rejected,
    activeStudents,
    totalStudents,
    todayLessons,
  ] = await Promise.all([
    db
      .select({ value: count() })
      .from(attendance)
      .where(
        and(
          eq(attendance.date, attendanceDateValue(date)),
          eq(attendance.status, "present")
        )
      ),
    db
      .select({ value: count() })
      .from(attendance)
      .where(
        and(
          eq(attendance.date, attendanceDateValue(date)),
          eq(attendance.status, "late")
        )
      ),
    db
      .select({ value: count() })
      .from(attendance)
      .where(
        and(
          eq(attendance.date, attendanceDateValue(date)),
          eq(attendance.status, "excused")
        )
      ),
    db
      .select({ value: count() })
      .from(scanLogs)
      .where(
        and(
          eq(scanLogs.attendanceStatus, "rejected"),
          gte(scanLogs.scanTime, dayStart),
          lt(scanLogs.scanTime, dayEnd)
        )
      ),
    db
      .select({ value: count() })
      .from(students)
      .where(eq(students.registrationStatus, "active")),
    db.select({ value: count() }).from(students),
    db
      .select({ value: count() })
      .from(lessons)
      .where(eq(lessons.lessonDate, attendanceDateValue(date))),
  ]);
  const presentCount = Number(present[0]?.value ?? 0);
  const lateCount = Number(late[0]?.value ?? 0);
  const activeCount = Number(activeStudents[0]?.value ?? 0);
  const totalCount = Number(totalStudents[0]?.value ?? 0);
  return {
    date,
    present: presentCount,
    late: lateCount,
    excused: Number(excused[0]?.value ?? 0),
    rejectedAttempts: Number(rejected[0]?.value ?? 0),
    activeStudents: activeCount,
    totalStudents: totalCount,
    absent: Math.max(activeCount - presentCount - lateCount, 0),
    attendancePercentage: activeCount
      ? Math.round(((presentCount + lateCount) / activeCount) * 1000) / 10
      : 0,
    todayLessons: Number(todayLessons[0]?.value ?? 0),
  };
}

export async function getAttendanceBreakdowns(date: string) {
  const db = await getDb();
  if (!db)
    return {
      byTeacher: [],
      byCourse: [],
      byGroup: [],
      consecutiveAbsences: [],
    };
  const dateValue = attendanceDateValue(date);
  const [byTeacher, byCourse, byGroup, absences] = await Promise.all([
    db
      .select({
        id: attendance.teacherId,
        name: teachers.fullName,
        total: count(),
        present: sql<number>`sum(case when ${attendance.status} in ('present','late') then 1 else 0 end)`,
      })
      .from(attendance)
      .leftJoin(teachers, eq(attendance.teacherId, teachers.id))
      .where(eq(attendance.date, dateValue))
      .groupBy(attendance.teacherId, teachers.fullName),
    db
      .select({
        id: attendance.courseId,
        name: courses.name,
        total: count(),
        present: sql<number>`sum(case when ${attendance.status} in ('present','late') then 1 else 0 end)`,
      })
      .from(attendance)
      .leftJoin(courses, eq(attendance.courseId, courses.id))
      .where(eq(attendance.date, dateValue))
      .groupBy(attendance.courseId, courses.name),
    db
      .select({
        name: attendance.groupName,
        total: count(),
        present: sql<number>`sum(case when ${attendance.status} in ('present','late') then 1 else 0 end)`,
      })
      .from(attendance)
      .where(
        and(
          eq(attendance.date, dateValue),
          sql`${attendance.groupName} IS NOT NULL`
        )
      )
      .groupBy(attendance.groupName),
    db
      .select({
        studentId: attendance.studentId,
        studentName: attendance.studentName,
        date: attendance.date,
        status: attendance.status,
      })
      .from(attendance)
      .where(eq(attendance.status, "absent"))
      .orderBy(desc(attendance.date)),
  ]);
  const absenceDates = new Map<
    string,
    { studentName: string; dates: string[] }
  >();
  for (const row of absences) {
    const current = absenceDates.get(row.studentId) ?? {
      studentName: row.studentName,
      dates: [],
    };
    const dateKey =
      row.date instanceof Date
        ? row.date.toISOString().slice(0, 10)
        : String(row.date).slice(0, 10);
    if (!current.dates.includes(dateKey)) current.dates.push(dateKey);
    absenceDates.set(row.studentId, current);
  }
  const consecutiveAbsences = Array.from(absenceDates.entries())
    .map(([studentId, value]) => {
      const dates = value.dates.sort((a, b) => b.localeCompare(a));
      let streak = dates.length ? 1 : 0;
      for (let index = 1; index < dates.length; index += 1) {
        const previous = new Date(
          `${dates[index - 1]}T00:00:00.000Z`
        ).getTime();
        const current = new Date(`${dates[index]}T00:00:00.000Z`).getTime();
        if (previous - current !== 24 * 60 * 60 * 1000) break;
        streak += 1;
      }
      return { studentId, studentName: value.studentName, streak };
    })
    .filter(item => item.streak > 0)
    .sort((a, b) => b.streak - a.streak)
    .slice(0, 20);
  return { byTeacher, byCourse, byGroup, consecutiveAbsences };
}

export async function getAttendanceById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(attendance)
    .where(eq(attendance.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function updateAttendanceStatus(
  id: number,
  status: "present" | "late" | "absent" | "excused",
  lateMinutes: number
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(attendance)
    .set({ status, lateMinutes, updatedAt: new Date() })
    .where(eq(attendance.id, id));
  return getAttendanceById(id);
}

export async function deleteAttendanceById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.delete(attendance).where(eq(attendance.id, id));
}

export async function listOrganizations() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(organizations).orderBy(asc(organizations.name));
}

export async function createOrganization(data: InsertOrganization) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(organizations).values(data);
  const rows = await db
    .select()
    .from(organizations)
    .where(eq(organizations.code, data.code))
    .limit(1);
  return rows[0];
}

export async function listBranches(organizationId?: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(branches)
    .where(
      organizationId ? eq(branches.organizationId, organizationId) : undefined
    )
    .orderBy(asc(branches.name));
}

export async function createBranch(data: InsertBranch) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(branches).values(data);
  const rows = await db
    .select()
    .from(branches)
    .where(
      and(
        eq(branches.organizationId, data.organizationId),
        eq(branches.code, data.code)
      )
    )
    .limit(1);
  return rows[0];
}

export async function updateBranch(id: number, data: Partial<InsertBranch>) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(branches)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(branches.id, id));
  const rows = await db
    .select()
    .from(branches)
    .where(eq(branches.id, id))
    .limit(1);
  return rows[0];
}

export async function getRoom(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
  return rows[0];
}

export async function listRooms(branchId?: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(rooms)
    .where(branchId ? eq(rooms.branchId, branchId) : undefined)
    .orderBy(asc(rooms.name));
}

export async function createRoom(data: InsertRoom) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(rooms).values(data);
  const rows = await db
    .select()
    .from(rooms)
    .where(and(eq(rooms.branchId, data.branchId), eq(rooms.name, data.name)))
    .limit(1);
  return rows[0];
}

export async function updateRoom(id: number, data: Partial<InsertRoom>) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(rooms)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(rooms.id, id));
  const rows = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
  return rows[0];
}

export async function createPaymentAndSubscription(
  payment: InsertPayment,
  subscription: Omit<InsertStudentSubscription, "paymentId">,
  selections: Array<
    Omit<
      import("../drizzle/schema").InsertSubscriptionSelection,
      "id" | "subscriptionId"
    >
  > = []
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db.transaction(async tx => {
    const paymentResult = await tx.insert(payments).values(payment);
    const paymentId = Number((paymentResult as any).insertId);
    await tx
      .insert(studentSubscriptions)
      .values({ ...subscription, paymentId, status: "active" });
    const rows = await tx
      .select()
      .from(studentSubscriptions)
      .where(eq(studentSubscriptions.paymentId, paymentId))
      .limit(1);
    const created = rows[0];
    if (created && selections.length)
      await tx.insert(subscriptionSelections).values(
        selections.map(selection => ({
          ...selection,
          subscriptionId: created.id,
        }))
      );
    return created;
  });
}

export async function listStudentSubscriptions(studentId: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ subscription: studentSubscriptions, plan: subscriptionPlans })
    .from(studentSubscriptions)
    .innerJoin(
      subscriptionPlans,
      eq(studentSubscriptions.planId, subscriptionPlans.id)
    )
    .where(eq(studentSubscriptions.studentId, studentId))
    .orderBy(desc(studentSubscriptions.createdAt));
}

export async function getStudentSubscriptionAccess(
  studentId: string,
  now = new Date(),
  fallbackStatus: "active" | "expiring_soon" | "expired" = "active"
) {
  const rows = await listStudentSubscriptions(studentId);
  const current = rows.find(
    ({ subscription }) =>
      subscription.status === "active" &&
      subscription.startsAt.getTime() <= now.getTime() &&
      subscription.endsAt.getTime() >= now.getTime()
  );
  if (current)
    return {
      status: "active" as const,
      expiresAt: current.subscription.endsAt,
      subscription: current.subscription,
      plan: current.plan,
    };
  const latest = rows[0];
  if (!latest)
    return {
      status: fallbackStatus,
      expiresAt: null,
      subscription: null,
      plan: null,
    };
  return {
    status: "expired" as const,
    expiresAt: latest.subscription.endsAt,
    subscription: latest.subscription,
    plan: latest.plan,
  };
}

export async function listAttendanceDevices(branchId?: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(attendanceDevices)
    .where(branchId ? eq(attendanceDevices.branchId, branchId) : undefined)
    .orderBy(asc(attendanceDevices.name));
}

export async function createAttendanceDevice(data: InsertAttendanceDevice) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(attendanceDevices).values(data);
  const rows = await db
    .select()
    .from(attendanceDevices)
    .where(eq(attendanceDevices.deviceKey, data.deviceKey))
    .limit(1);
  return rows[0];
}

export async function updateAttendanceDevice(
  id: number,
  data: Partial<InsertAttendanceDevice>
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(attendanceDevices)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(attendanceDevices.id, id));
  const rows = await db
    .select()
    .from(attendanceDevices)
    .where(eq(attendanceDevices.id, id))
    .limit(1);
  return rows[0];
}

export async function listRecentPayments(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(payments)
    .orderBy(desc(payments.paymentDate))
    .limit(Math.min(Math.max(limit, 1), 200));
}

export async function getFinancialSummary() {
  const db = await getDb();
  if (!db)
    return {
      completedPayments: 0,
      collectedAmount: "0",
      activeSubscriptions: 0,
    };
  const [paymentRows, subscriptionRows] = await Promise.all([
    db
      .select({
        total: sql<string>`coalesce(sum(${payments.amount}), 0)`,
        count: count(),
      })
      .from(payments)
      .where(eq(payments.status, "completed")),
    db
      .select({ count: count() })
      .from(studentSubscriptions)
      .where(eq(studentSubscriptions.status, "active")),
  ]);
  return {
    completedPayments: Number(paymentRows[0]?.count ?? 0),
    collectedAmount: String(paymentRows[0]?.total ?? "0"),
    activeSubscriptions: Number(subscriptionRows[0]?.count ?? 0),
  };
}

export async function listSubscriptionPlans() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(subscriptionPlans)
    .orderBy(asc(subscriptionPlans.name));
}

export async function getSubscriptionPlan(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.id, id))
    .limit(1);
  return rows[0];
}

export async function createSubscriptionPlan(data: InsertSubscriptionPlan) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(subscriptionPlans).values(data);
  const rows = await db
    .select()
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.code, data.code))
    .limit(1);
  return rows[0];
}

export async function updateSubscriptionPlan(
  id: number,
  data: Partial<InsertSubscriptionPlan>
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(subscriptionPlans)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(subscriptionPlans.id, id));
  const rows = await db
    .select()
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.id, id))
    .limit(1);
  return rows[0];
}

export async function listOffers() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(offers)
    .orderBy(desc(offers.priority), desc(offers.createdAt));
}
export async function getOfferById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(offers).where(eq(offers.id, id)).limit(1);
  return rows[0];
}
export async function listOfferTiers(offerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(offerTeacherTiers)
    .where(eq(offerTeacherTiers.offerId, offerId))
    .orderBy(asc(offerTeacherTiers.minTeachers));
}
export async function listOfferRules(offerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(offerRules).where(eq(offerRules.offerId, offerId));
}
export async function listOfferUsage(offerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(offerUsage)
    .where(eq(offerUsage.offerId, offerId))
    .orderBy(desc(offerUsage.usedAt));
}
export async function createOffer(
  data: import("../drizzle/schema").InsertOffer,
  tiers: Array<
    Omit<import("../drizzle/schema").InsertOfferTeacherTier, "id" | "offerId">
  > = [],
  rules: Array<
    Omit<import("../drizzle/schema").InsertOfferRule, "id" | "offerId">
  > = []
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db.transaction(async tx => {
    const result = await tx.insert(offers).values(data);
    const offerId = Number((result as any).insertId);
    if (tiers.length)
      await tx
        .insert(offerTeacherTiers)
        .values(tiers.map(tier => ({ ...tier, offerId })));
    if (rules.length)
      await tx
        .insert(offerRules)
        .values(rules.map(rule => ({ ...rule, offerId })));
    const rows = await tx
      .select()
      .from(offers)
      .where(eq(offers.id, offerId))
      .limit(1);
    return {
      offer: rows[0],
      tiers: await tx
        .select()
        .from(offerTeacherTiers)
        .where(eq(offerTeacherTiers.offerId, offerId))
        .orderBy(asc(offerTeacherTiers.minTeachers)),
      rules: await tx
        .select()
        .from(offerRules)
        .where(eq(offerRules.offerId, offerId)),
    };
  });
}
export async function updateOffer(
  id: number,
  data: Partial<import("../drizzle/schema").InsertOffer>,
  tiers?: Array<
    Omit<import("../drizzle/schema").InsertOfferTeacherTier, "id" | "offerId">
  >,
  rules?: Array<
    Omit<import("../drizzle/schema").InsertOfferRule, "id" | "offerId">
  >
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db.transaction(async tx => {
    await tx
      .update(offers)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(offers.id, id));
    if (tiers) {
      await tx
        .delete(offerTeacherTiers)
        .where(eq(offerTeacherTiers.offerId, id));
      if (tiers.length)
        await tx
          .insert(offerTeacherTiers)
          .values(tiers.map(tier => ({ ...tier, offerId: id })));
    }
    if (rules) {
      await tx.delete(offerRules).where(eq(offerRules.offerId, id));
      if (rules.length)
        await tx
          .insert(offerRules)
          .values(rules.map(rule => ({ ...rule, offerId: id })));
    }
    const rows = await tx
      .select()
      .from(offers)
      .where(eq(offers.id, id))
      .limit(1);
    return {
      offer: rows[0],
      tiers: await tx
        .select()
        .from(offerTeacherTiers)
        .where(eq(offerTeacherTiers.offerId, id))
        .orderBy(asc(offerTeacherTiers.minTeachers)),
      rules: await tx
        .select()
        .from(offerRules)
        .where(eq(offerRules.offerId, id)),
    };
  });
}
export async function getEligibleOffers(studentId: string, now = new Date()) {
  const db = await getDb();
  if (!db) return [];
  const studentRows = await db
    .select()
    .from(students)
    .where(eq(students.studentId, studentId))
    .limit(1);
  const student = studentRows[0];
  if (!student || student.registrationStatus !== "active") return [];
  const [activeOffers, branchRows] = await Promise.all([
    db.select().from(offers).where(eq(offers.active, true)),
    student.branchId
      ? db
          .select()
          .from(branches)
          .where(eq(branches.id, student.branchId))
          .limit(1)
      : Promise.resolve([]),
  ]);
  const branch = branchRows[0];
  const eligible: typeof activeOffers = [];
  for (const offer of activeOffers) {
    if (
      (offer.validFrom && now < offer.validFrom) ||
      (offer.validUntil && now > offer.validUntil) ||
      (offer.maxUses !== null && offer.usedCount >= offer.maxUses)
    )
      continue;
    const targetMatches =
      offer.targetType === "all" ||
      (offer.targetType === "student" && offer.targetId === student.id) ||
      (offer.targetType === "branch" && offer.targetId === student.branchId) ||
      (offer.targetType === "organization" &&
        offer.targetId === branch?.organizationId);
    if (!targetMatches) continue;
    const rules = await db
      .select()
      .from(offerRules)
      .where(eq(offerRules.offerId, offer.id));
    const academicRuleMatches =
      !rules.length ||
      rules.some(
        rule =>
          (!rule.branchId || rule.branchId === student.branchId) &&
          (!rule.educationalStage ||
            rule.educationalStage === student.educationalStage) &&
          (!rule.grade || rule.grade === student.grade) &&
          (!rule.educationSystem ||
            rule.educationSystem === student.educationSystem) &&
          (!rule.academicTrack ||
            rule.academicTrack === student.academicTrack) &&
          (!rule.section || rule.section === student.class) &&
          (!rule.groupName || rule.groupName === student.group)
      );
    if (academicRuleMatches) eligible.push(offer);
  }
  return eligible.sort(
    (a, b) =>
      b.priority - a.priority || Number(b.usedCount) - Number(a.usedCount)
  );
}
export async function calculateOfferPrice(input: {
  planPrice: string;
  offer: import("../drizzle/schema").Offer;
  tier?: import("../drizzle/schema").OfferTeacherTier;
}) {
  const gross = Math.max(Number(input.planPrice), 0);
  let final = gross;
  if (input.offer.offerType === "percentage")
    final = gross * (1 - Number(input.offer.percentage || 0) / 100);
  else if (
    input.offer.offerType === "fixed" ||
    input.offer.offerType === "lesson_count"
  )
    final = gross - Number(input.offer.fixedAmount || 0);
  else if (
    (input.offer.offerType === "teacher_tier" ||
      input.offer.offerType === "package_price") &&
    input.tier
  )
    final =
      input.tier.priceMode === "final_price"
        ? Number(input.tier.value)
        : gross -
          (input.tier.discountType === "percentage"
            ? gross * (Number(input.tier.value) / 100)
            : Number(input.tier.value));
  else if (input.offer.offerType === "package_price")
    final = Number(input.offer.fixedAmount || gross);
  final = Math.min(Math.max(final, 0), gross);
  return {
    grossAmount: gross.toFixed(2),
    discountAmount: (gross - final).toFixed(2),
    finalAmount: final.toFixed(2),
  };
}
export type SubscriptionSelectionInput = {
  teacherId: number;
  courseId: number;
  scheduleId?: number | null;
};

export async function validateSubscriptionSelections(
  query: any,
  student: import("../drizzle/schema").Student,
  selections: SubscriptionSelectionInput[]
) {
  const unique = new Set(
    selections.map(selection => `${selection.teacherId}:${selection.courseId}`)
  );
  if (unique.size !== selections.length) throw new Error("DUPLICATE_SELECTION");
  for (const selection of selections) {
    const assignment = (
      await query
        .select()
        .from(teacherAssignments)
        .where(
          and(
            eq(teacherAssignments.teacherId, selection.teacherId),
            eq(teacherAssignments.courseId, selection.courseId),
            eq(
              teacherAssignments.educationalStage,
              student.educationalStage || ""
            ),
            eq(teacherAssignments.grade, student.grade || "")
          )
        )
        .limit(1)
    )[0];
    if (
      !assignment ||
      (assignment.educationSystem &&
        assignment.educationSystem !== student.educationSystem) ||
      (assignment.academicTrack &&
        assignment.academicTrack !== student.academicTrack) ||
      (assignment.section && assignment.section !== student.class)
    )
      throw new Error("TEACHER_SUBJECT_NOT_ELIGIBLE");
    if (selection.scheduleId) {
      const schedule = (
        await query
          .select()
          .from(teacherSchedules)
          .where(
            and(
              eq(teacherSchedules.id, selection.scheduleId),
              eq(teacherSchedules.teacherId, selection.teacherId),
              eq(teacherSchedules.active, true)
            )
          )
          .limit(1)
      )[0];
      if (!schedule) throw new Error("SCHEDULE_NOT_ELIGIBLE");
    }
  }
}

export async function validateStudentSubscriptionSelections(
  studentId: string,
  selections: SubscriptionSelectionInput[]
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  const student = (
    await db
      .select()
      .from(students)
      .where(eq(students.studentId, studentId))
      .limit(1)
  )[0];
  if (!student || student.registrationStatus !== "active")
    throw new Error("STUDENT_UNAVAILABLE");
  await validateSubscriptionSelections(db, student, selections);
}

export async function listEligibleTeacherSelections(studentId: string) {
  const db = await getDb();
  if (!db) return [];
  const student = (
    await db
      .select()
      .from(students)
      .where(eq(students.studentId, studentId))
      .limit(1)
  )[0];
  if (!student || student.registrationStatus !== "active") return [];
  const assignments = await db
    .select({
      assignment: teacherAssignments,
      teacher: teachers,
      course: courses,
    })
    .from(teacherAssignments)
    .innerJoin(teachers, eq(teacherAssignments.teacherId, teachers.id))
    .innerJoin(courses, eq(teacherAssignments.courseId, courses.id))
    .where(
      and(
        eq(teacherAssignments.educationalStage, student.educationalStage || ""),
        eq(teacherAssignments.grade, student.grade || ""),
        eq(teachers.accountStatus, "active"),
        eq(courses.active, true)
      )
    );
  const matching = assignments.filter(
    ({ assignment }) =>
      (!assignment.educationSystem ||
        assignment.educationSystem === student.educationSystem) &&
      (!assignment.academicTrack ||
        assignment.academicTrack === student.academicTrack) &&
      (!assignment.section || assignment.section === student.class)
  );
  return Promise.all(
    matching.map(async ({ assignment, teacher, course }) => ({
      teacher,
      course,
      assignment,
      schedules: await db
        .select()
        .from(teacherSchedules)
        .where(
          and(
            eq(teacherSchedules.teacherId, teacher.id),
            eq(teacherSchedules.active, true)
          )
        )
        .orderBy(
          asc(teacherSchedules.dayOfWeek),
          asc(teacherSchedules.startTime)
        ),
    }))
  );
}

export async function redeemOfferAndSubscription(input: {
  studentId: string;
  planId: number;
  offerId: number;
  paymentMethod: string;
  reference?: string;
  startsAt: Date;
  endsAt: Date;
  pricing: { grossAmount: string; discountAmount: string; finalAmount: string };
  pricingSnapshot: string;
  selections?: SubscriptionSelectionInput[];
}) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db.transaction(async tx => {
    const student = (
      await tx
        .select()
        .from(students)
        .where(eq(students.studentId, input.studentId))
        .limit(1)
    )[0];
    const plan = (
      await tx
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, input.planId))
        .limit(1)
    )[0];
    const offer = (
      await tx
        .select()
        .from(offers)
        .where(eq(offers.id, input.offerId))
        .limit(1)
    )[0];
    if (
      !student ||
      student.registrationStatus !== "active" ||
      !plan?.active ||
      !offer?.active
    )
      throw new Error("OFFER_UNAVAILABLE");
    const now = new Date();
    if (
      (offer.validFrom && now < offer.validFrom) ||
      (offer.validUntil && now > offer.validUntil) ||
      (offer.maxUses !== null && offer.usedCount >= offer.maxUses)
    )
      throw new Error("OFFER_UNAVAILABLE");
    const selections = input.selections ?? [];
    await validateSubscriptionSelections(tx, student, selections);
    const rules = await tx
      .select()
      .from(offerRules)
      .where(eq(offerRules.offerId, offer.id));
    const branch = student.branchId
      ? (
          await tx
            .select()
            .from(branches)
            .where(eq(branches.id, student.branchId))
            .limit(1)
        )[0]
      : undefined;
    const targetMatches =
      offer.targetType === "all" ||
      (offer.targetType === "student" && offer.targetId === student.id) ||
      (offer.targetType === "branch" && offer.targetId === student.branchId) ||
      (offer.targetType === "organization" &&
        offer.targetId === branch?.organizationId);
    const ruleMatches =
      !rules.length ||
      rules.some(
        rule =>
          (!rule.branchId || rule.branchId === student.branchId) &&
          (!rule.educationalStage ||
            rule.educationalStage === student.educationalStage) &&
          (!rule.grade || rule.grade === student.grade) &&
          (!rule.educationSystem ||
            rule.educationSystem === student.educationSystem) &&
          (!rule.academicTrack ||
            rule.academicTrack === student.academicTrack) &&
          (!rule.section || rule.section === student.class) &&
          (!rule.groupName || rule.groupName === student.group) &&
          (!rule.courseId ||
            selections.some(
              selection => selection.courseId === rule.courseId
            )) &&
          (!rule.minTeachers || selections.length >= rule.minTeachers) &&
          (!rule.maxTeachers || selections.length <= rule.maxTeachers)
      );
    if (!targetMatches || !ruleMatches) throw new Error("STUDENT_NOT_ELIGIBLE");
    const tiers = await tx
      .select()
      .from(offerTeacherTiers)
      .where(eq(offerTeacherTiers.offerId, offer.id))
      .orderBy(asc(offerTeacherTiers.minTeachers));
    const tier =
      offer.offerType === "teacher_tier" || offer.offerType === "package_price"
        ? tiers.find(
            candidate =>
              selections.length >= candidate.minTeachers &&
              (candidate.maxTeachers === null ||
                selections.length <= candidate.maxTeachers)
          )
        : undefined;
    if (
      (offer.offerType === "teacher_tier" ||
        offer.offerType === "package_price") &&
      !tier
    )
      throw new Error("TIER_NOT_FOUND");
    const calculated = await calculateOfferPrice({
      planPrice: String(plan.price),
      offer,
      tier,
    });
    if (
      calculated.grossAmount !== input.pricing.grossAmount ||
      calculated.discountAmount !== input.pricing.discountAmount ||
      calculated.finalAmount !== input.pricing.finalAmount
    )
      throw new Error("OFFER_PRICE_CHANGED");
    if (
      offer.allowOncePerStudent ||
      rules.some(rule => rule.oneTimePerStudent)
    ) {
      const existing = await tx
        .select()
        .from(offerUsage)
        .where(
          and(
            eq(offerUsage.offerId, offer.id),
            eq(offerUsage.studentId, student.studentId)
          )
        )
        .limit(1);
      if (existing[0]) throw new Error("OFFER_ALREADY_USED");
    }
    const usageKey = `${input.offerId}:${input.studentId}:${input.planId}:${input.startsAt.toISOString()}`;
    await tx
      .insert(offerUsage)
      .values({ offerId: input.offerId, studentId: input.studentId, usageKey });
    const usageUpdate = await tx
      .update(offers)
      .set({ usedCount: sql`${offers.usedCount} + 1`, updatedAt: new Date() })
      .where(
        and(
          eq(offers.id, input.offerId),
          eq(offers.active, true),
          sql`(${offers.maxUses} is null or ${offers.usedCount} < ${offers.maxUses})`
        )
      );
    if (Number((usageUpdate as any).affectedRows ?? 1) !== 1)
      throw new Error("OFFER_UNAVAILABLE");
    const paymentResult = await tx.insert(payments).values({
      studentId: input.studentId,
      amount: calculated.finalAmount,
      paymentMethod: input.paymentMethod,
      reference: input.reference,
      status: "completed",
      offerId: input.offerId,
      paymentDate: new Date(),
    });
    const paymentId = Number((paymentResult as any).insertId);
    await tx.insert(studentSubscriptions).values({
      studentId: input.studentId,
      planId: input.planId,
      paymentId,
      offerId: input.offerId,
      grossAmount: calculated.grossAmount,
      discountAmount: calculated.discountAmount,
      finalAmount: calculated.finalAmount,
      pricingSnapshot: input.pricingSnapshot,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      status: "active",
    });
    const subscription = (
      await tx
        .select()
        .from(studentSubscriptions)
        .where(eq(studentSubscriptions.paymentId, paymentId))
        .limit(1)
    )[0];
    if (subscription && selections.length)
      await tx.insert(subscriptionSelections).values(
        selections.map(selection => ({
          ...selection,
          subscriptionId: subscription.id,
        }))
      );
    if (subscription)
      await tx
        .update(offerUsage)
        .set({ subscriptionId: subscription.id })
        .where(eq(offerUsage.usageKey, usageKey));
    return subscription;
  });
}
export async function listDiscountCodes() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(discountCodes).orderBy(desc(discountCodes.createdAt));
}

export async function createDiscountCode(data: InsertDiscountCode) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(discountCodes).values(data);
  const rows = await db
    .select()
    .from(discountCodes)
    .where(eq(discountCodes.code, data.code))
    .limit(1);
  return rows[0];
}

export async function updateDiscountCode(
  id: number,
  data: Partial<InsertDiscountCode>
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.update(discountCodes).set(data).where(eq(discountCodes.id, id));
  const rows = await db
    .select()
    .from(discountCodes)
    .where(eq(discountCodes.id, id))
    .limit(1);
  return rows[0];
}

export async function getSystemHealth() {
  const startedAt = Date.now();
  try {
    const db = await getDb();
    if (!db)
      return {
        database: "unavailable" as const,
        latencyMs: null,
        checkedAt: new Date(),
      };
    await db.execute(sql`select 1`);
    return {
      database: "healthy" as const,
      latencyMs: Date.now() - startedAt,
      checkedAt: new Date(),
    };
  } catch {
    return {
      database: "degraded" as const,
      latencyMs: Date.now() - startedAt,
      checkedAt: new Date(),
    };
  }
}

export async function createPlatformAuditLog(
  data: typeof platformAuditLogs.$inferInsert
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(platformAuditLogs).values(data);
}

export async function listPlatformAuditLogs(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(platformAuditLogs)
    .orderBy(desc(platformAuditLogs.createdAt))
    .limit(limit);
}

export async function listPlatformModules() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(platformModules)
    .where(eq(platformModules.archived, false))
    .orderBy(asc(platformModules.name));
}

export async function createPlatformModule(
  data: typeof platformModules.$inferInsert
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(platformModules).values(data);
  const rows = await db
    .select()
    .from(platformModules)
    .where(eq(platformModules.moduleKey, data.moduleKey))
    .limit(1);
  return rows[0];
}

export async function updatePlatformModule(
  id: number,
  data: Partial<typeof platformModules.$inferInsert>
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(platformModules)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(platformModules.id, id));
  const rows = await db
    .select()
    .from(platformModules)
    .where(eq(platformModules.id, id))
    .limit(1);
  return rows[0];
}

export async function archivePlatformModule(id: number, updatedBy: number) {
  return updatePlatformModule(id, {
    archived: true,
    enabled: false,
    updatedBy,
  });
}

export async function listPlatformFeatures() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(platformFeatures)
    .where(eq(platformFeatures.archived, false))
    .orderBy(asc(platformFeatures.name));
}

export async function getPlatformFeature(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(platformFeatures)
    .where(eq(platformFeatures.id, id))
    .limit(1);
  return rows[0];
}

export async function createPlatformFeature(data: InsertPlatformFeature) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(platformFeatures).values(data);
  const rows = await db
    .select()
    .from(platformFeatures)
    .where(eq(platformFeatures.featureKey, data.featureKey))
    .limit(1);
  return rows[0];
}

export async function updatePlatformFeature(
  id: number,
  data: Partial<InsertPlatformFeature>
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(platformFeatures)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(platformFeatures.id, id));
  const rows = await db
    .select()
    .from(platformFeatures)
    .where(eq(platformFeatures.id, id))
    .limit(1);
  return rows[0];
}

export async function archivePlatformFeature(id: number, updatedBy: number) {
  return updatePlatformFeature(id, {
    archived: true,
    enabled: false,
    updatedBy,
  });
}

export async function listPlatformFeatureAccess(featureId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(platformFeatureAccess)
    .where(eq(platformFeatureAccess.featureId, featureId));
}

export async function grantPlatformFeatureAccess(
  data: InsertPlatformFeatureAccess
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .insert(platformFeatureAccess)
    .values(data)
    .onDuplicateKeyUpdate({
      set: {
        enabled: data.enabled ?? true,
        startsAt: data.startsAt ?? null,
        expiresAt: data.expiresAt ?? null,
        createdBy: data.createdBy,
      },
    });
  return listPlatformFeatureAccess(data.featureId);
}
export async function revokePlatformFeatureAccess(
  featureId: number,
  subjectType: "user" | "employee" | "organization",
  subjectId: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .delete(platformFeatureAccess)
    .where(
      and(
        eq(platformFeatureAccess.featureId, featureId),
        eq(platformFeatureAccess.subjectType, subjectType),
        eq(platformFeatureAccess.subjectId, subjectId)
      )
    );
  return listPlatformFeatureAccess(featureId);
}

export async function listPlatformFeatureDependencies(featureId?: number) {
  const db = await getDb();
  if (!db) return [];
  return featureId == null
    ? db.select().from(platformFeatureDependencies)
    : db
        .select()
        .from(platformFeatureDependencies)
        .where(eq(platformFeatureDependencies.featureId, featureId));
}

export async function createPlatformFeatureDependency(
  data: typeof platformFeatureDependencies.$inferInsert
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .insert(platformFeatureDependencies)
    .values(data)
    .onDuplicateKeyUpdate({ set: { createdBy: data.createdBy } });
  return listPlatformFeatureDependencies(data.featureId);
}

export async function deletePlatformFeatureDependency(
  featureId: number,
  requiresFeatureId: number
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .delete(platformFeatureDependencies)
    .where(
      and(
        eq(platformFeatureDependencies.featureId, featureId),
        eq(platformFeatureDependencies.requiresFeatureId, requiresFeatureId)
      )
    );
  return listPlatformFeatureDependencies(featureId);
}

function withinFeatureWindow(
  startsAt: Date | null,
  expiresAt: Date | null,
  now: Date
) {
  return (!startsAt || startsAt <= now) && (!expiresAt || expiresAt > now);
}

export async function getEffectivePlatformFeatures(
  organizationId?: number,
  now = new Date()
) {
  const db = await getDb();
  if (!db) return [];
  const features = await db
    .select()
    .from(platformFeatures)
    .where(eq(platformFeatures.archived, false));
  const accesses =
    organizationId == null
      ? []
      : await db
          .select()
          .from(platformFeatureAccess)
          .where(
            and(
              eq(platformFeatureAccess.subjectType, "organization"),
              eq(platformFeatureAccess.subjectId, String(organizationId))
            )
          );
  const byFeature = new Map(accesses.map(access => [access.featureId, access]));
  const dependencies = await db.select().from(platformFeatureDependencies);
  const enabledKeys = new Set(
    features
      .filter(feature => {
        const override = byFeature.get(feature.id);
        return (
          (override ? override.enabled : feature.enabled) &&
          withinFeatureWindow(
            override?.startsAt ?? feature.startsAt,
            override?.expiresAt ?? feature.expiresAt,
            now
          )
        );
      })
      .map(feature => feature.featureKey)
  );
  const keyById = new Map(
    features.map(feature => [feature.id, feature.featureKey])
  );
  const blocked = new Set(
    dependencies
      .filter(dependency => {
        const featureKey = keyById.get(dependency.featureId);
        const requiredKey = keyById.get(dependency.requiresFeatureId);
        return Boolean(
          featureKey &&
            enabledKeys.has(featureKey) &&
            requiredKey &&
            !enabledKeys.has(requiredKey)
        );
      })
      .map(dependency => keyById.get(dependency.featureId))
      .filter((key): key is string => Boolean(key))
  );
  return features.filter(
    feature =>
      enabledKeys.has(feature.featureKey) && !blocked.has(feature.featureKey)
  );
}

export async function isPlatformFeatureEnabled(
  featureKey: string,
  organizationId?: number,
  now = new Date()
) {
  const catalog = await listPlatformFeatures();
  // A freshly reset system has no catalog yet; keep the existing bootstrap flow usable
  // until the Platform Owner defines the tenant feature catalog.
  if (!catalog.length) return true;
  return (await getEffectivePlatformFeatures(organizationId, now)).some(
    feature => feature.featureKey === featureKey
  );
}

// Scan & Attendance module helpers
function qrTokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createSecureQrValue() {
  return `EDUQR:${randomBytes(32).toString("base64url")}`;
}

export async function issueStudentQrToken(studentId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  const token = createSecureQrValue();
  const now = new Date();
  const active = await db
    .select({ id: studentQrTokens.id })
    .from(studentQrTokens)
    .where(
      and(
        eq(studentQrTokens.studentId, studentId),
        eq(studentQrTokens.status, "active")
      )
    )
    .orderBy(desc(studentQrTokens.createdAt))
    .limit(1);
  await db.transaction(async tx => {
    if (active[0])
      await tx
        .update(studentQrTokens)
        .set({ status: "revoked", revokedAt: now })
        .where(eq(studentQrTokens.id, active[0].id));
    await tx.insert(studentQrTokens).values({
      studentId,
      tokenHash: qrTokenHash(token),
      tokenLast4: token.slice(-4),
      status: "active",
      issuedAt: now,
      createdAt: now,
      regeneratedFrom: active[0]?.id ?? null,
    });
  });
  const row = await db
    .select()
    .from(studentQrTokens)
    .where(eq(studentQrTokens.tokenHash, qrTokenHash(token)))
    .limit(1);
  return { token, record: row[0] };
}

export async function getStudentQrToken(studentId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(studentQrTokens)
    .where(
      and(
        eq(studentQrTokens.studentId, studentId),
        eq(studentQrTokens.status, "active")
      )
    )
    .orderBy(desc(studentQrTokens.createdAt))
    .limit(1);
  return rows[0];
}

export async function updateStudentQrStatus(
  id: number,
  status: "active" | "inactive" | "revoked"
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(studentQrTokens)
    .set({ status, revokedAt: status === "revoked" ? new Date() : null })
    .where(eq(studentQrTokens.id, id));
  const rows = await db
    .select()
    .from(studentQrTokens)
    .where(eq(studentQrTokens.id, id))
    .limit(1);
  return rows[0];
}

export async function resolveStudentByQrValue(value: string) {
  const raw = value.trim();
  if (!raw) return undefined;
  const db = await getDb();
  if (!db) return undefined;
  if (!raw.startsWith("EDUQR:"))
    return getStudentByStudentId(raw.replace(/^EDU[-\\s]?/i, ""));
  const rows = await db
    .select({ student: students, qr: studentQrTokens })
    .from(studentQrTokens)
    .innerJoin(students, eq(students.studentId, studentQrTokens.studentId))
    .where(
      and(
        eq(studentQrTokens.tokenHash, qrTokenHash(raw)),
        eq(studentQrTokens.status, "active")
      )
    )
    .limit(1);
  const match = rows[0];
  if (
    !match ||
    (match.qr.expiresAt && match.qr.expiresAt < new Date()) ||
    match.student.registrationStatus !== "active"
  )
    return undefined;
  return match.student;
}

export async function createAttendanceSession(
  data: typeof attendanceSessions.$inferInsert
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  const existing = await db
    .select()
    .from(attendanceSessions)
    .where(
      and(
        eq(attendanceSessions.lessonId, data.lessonId),
        eq(attendanceSessions.status, "open")
      )
    )
    .limit(1);
  if (existing[0]) return existing[0];
  await db.insert(attendanceSessions).values(data);
  const rows = await db
    .select()
    .from(attendanceSessions)
    .where(
      and(
        eq(attendanceSessions.lessonId, data.lessonId),
        eq(attendanceSessions.status, "open")
      )
    )
    .orderBy(desc(attendanceSessions.createdAt))
    .limit(1);
  return rows[0];
}

export async function getAttendanceSession(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select({
      session: attendanceSessions,
      lesson: lessons,
      teacher: teachers,
      course: courses,
      room: rooms,
    })
    .from(attendanceSessions)
    .innerJoin(lessons, eq(attendanceSessions.lessonId, lessons.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .leftJoin(rooms, eq(lessons.roomId, rooms.id))
    .where(eq(attendanceSessions.id, id))
    .limit(1);
  return rows[0];
}

export async function listAttendanceSessions(date?: string) {
  const db = await getDb();
  if (!db) return [];
  const query = db
    .select({
      session: attendanceSessions,
      lesson: lessons,
      teacher: teachers,
      course: courses,
      room: rooms,
    })
    .from(attendanceSessions)
    .innerJoin(lessons, eq(attendanceSessions.lessonId, lessons.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .leftJoin(rooms, eq(lessons.roomId, rooms.id));
  return date
    ? query
        .where(eq(lessons.lessonDate, attendanceDateValue(date)))
        .orderBy(desc(attendanceSessions.createdAt))
    : query.orderBy(desc(attendanceSessions.createdAt));
}

export async function closeAttendanceSession(
  sessionId: number,
  endedAt = new Date()
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db.transaction(async tx => {
    const sessionRows = await tx
      .select({ session: attendanceSessions, lesson: lessons })
      .from(attendanceSessions)
      .innerJoin(lessons, eq(attendanceSessions.lessonId, lessons.id))
      .where(eq(attendanceSessions.id, sessionId))
      .limit(1);
    const current = sessionRows[0];
    if (!current) throw new Error("Attendance session not found.");
    if (current.session.status === "closed")
      return getAttendanceSession(sessionId);
    const lessonDate = attendanceDateValue(
      String(current.lesson.lessonDate).slice(0, 10)
    );
    const roster = await tx
      .select({ student: students })
      .from(lessonStudents)
      .innerJoin(students, eq(lessonStudents.studentId, students.studentId))
      .where(
        and(
          eq(lessonStudents.lessonId, current.lesson.id),
          eq(students.registrationStatus, "active")
        )
      );
    for (const row of roster) {
      const key = `${row.student.studentId}:${String(current.lesson.lessonDate).slice(0, 10)}:${current.lesson.id}`;
      const existing = await tx
        .select({ id: attendance.id })
        .from(attendance)
        .where(eq(attendance.attendanceKey, key))
        .limit(1);
      if (!existing[0]) {
        await tx.insert(attendance).values({
          studentId: row.student.studentId,
          studentName: row.student.fullName,
          date: lessonDate,
          day: new Intl.DateTimeFormat("ar-EG", {
            timeZone: "Africa/Cairo",
            weekday: "long",
          }).format(endedAt),
          checkInTime: endedAt,
          time: endedAt,
          status: "absent",
          lateMinutes: 0,
          operator: "النظام",
          device: "session_close",
          attendanceKey: key,
          lessonId: current.lesson.id,
          attendanceSessionId: sessionId,
          teacherId: current.lesson.teacherId,
          courseId: current.lesson.courseId,
          section: current.lesson.section,
          groupName: current.lesson.groupName,
          roomId: current.lesson.roomId,
          scheduledStartTime: current.lesson.startTime,
          scheduledEndTime: current.lesson.endTime,
          subscriptionStatus: undefined,
          priceSnapshot: current.lesson.priceSnapshot,
          createdAt: endedAt,
          updatedAt: endedAt,
        });
      }
    }
    const totals = await tx
      .select({ status: attendance.status, total: count() })
      .from(attendance)
      .where(eq(attendance.lessonId, current.lesson.id))
      .groupBy(attendance.status);
    const values = new Map(
      totals.map(item => [item.status, Number(item.total)])
    );
    await tx
      .update(attendanceSessions)
      .set({
        status: "closed",
        endedAt,
        finalTotal: roster.length,
        finalPresent: values.get("present") ?? 0,
        finalLate: values.get("late") ?? 0,
        finalAbsent: values.get("absent") ?? 0,
        finalExcused: values.get("excused") ?? 0,
      })
      .where(
        and(
          eq(attendanceSessions.id, sessionId),
          eq(attendanceSessions.status, "open")
        )
      );
    await tx
      .update(lessons)
      .set({ status: "completed", updatedAt: endedAt })
      .where(
        and(
          eq(lessons.id, current.lesson.id),
          sql`${lessons.status} <> 'cancelled'`
        )
      );
    return getAttendanceSession(sessionId);
  });
}

export async function getCenterEntry(
  studentId: string,
  branchId: number,
  date: Date
) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(centerEntries)
    .where(
      and(
        eq(centerEntries.studentId, studentId),
        eq(centerEntries.branchId, branchId),
        eq(centerEntries.date, date)
      )
    )
    .limit(1);
  return rows[0];
}

export async function createCenterEntry(
  data: typeof centerEntries.$inferInsert
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(centerEntries).values(data);
  return getCenterEntry(data.studentId, data.branchId, data.date);
}

export async function checkoutCenterEntry(
  id: number,
  checkOutTime = new Date()
) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db
    .update(centerEntries)
    .set({ checkOutTime })
    .where(
      and(eq(centerEntries.id, id), sql`${centerEntries.checkOutTime} IS NULL`)
    );
  const rows = await db
    .select()
    .from(centerEntries)
    .where(eq(centerEntries.id, id))
    .limit(1);
  return rows[0];
}

export async function listCenterEntries(date: string, branchId?: number) {
  const db = await getDb();
  if (!db) return [];
  const filters = [eq(centerEntries.date, attendanceDateValue(date))];
  if (branchId) filters.push(eq(centerEntries.branchId, branchId));
  return db
    .select({ entry: centerEntries, student: students, branch: branches })
    .from(centerEntries)
    .innerJoin(students, eq(centerEntries.studentId, students.studentId))
    .innerJoin(branches, eq(centerEntries.branchId, branches.id))
    .where(and(...filters))
    .orderBy(desc(centerEntries.checkInTime));
}

export async function createQrScanLog(data: typeof qrScanLogs.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  await db.insert(qrScanLogs).values(data);
}

export async function listQrScanLogs(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ log: qrScanLogs, student: students })
    .from(qrScanLogs)
    .leftJoin(students, eq(qrScanLogs.studentId, students.studentId))
    .orderBy(desc(qrScanLogs.timestamp))
    .limit(limit);
}

export async function createAttendanceNotification(
  data: typeof attendanceNotifications.$inferInsert
) {
  const db = await getDb();
  if (!db) return;
  await db.insert(attendanceNotifications).values(data);
}

export async function listAttendanceNotifications(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(attendanceNotifications)
    .orderBy(desc(attendanceNotifications.createdAt))
    .limit(limit);
}
