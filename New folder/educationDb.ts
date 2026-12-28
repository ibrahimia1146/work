import { and, asc, desc, eq, gt, inArray, lt, or, sql } from "drizzle-orm";
import { absencePolicies, academicOptions, attendance, courses, duplicateRules, featureFlags, InsertAttendance, InsertCourse, InsertLesson, InsertTeacher, lessonStudents, students, lessons, teacherAssignments, teacherQuotas, teacherSchedules, teachers, rooms } from "../drizzle/schema";
import { getDb } from "./db";

export async function isAcademicOptionConfigured(category: "stage" | "system" | "grade" | "track" | "section", label: string) {
  const db = await getDb();
  if (!db || !label) return false;
  const rows = await db.select({ id: academicOptions.id }).from(academicOptions).where(and(eq(academicOptions.category, category), eq(academicOptions.label, label.trim()), eq(academicOptions.active, true))).limit(1);
  return Boolean(rows[0]);
}

export async function listAcademicOptions(category?: "stage" | "system" | "grade" | "track" | "section", parentKey?: string) {
  const db = await getDb();
  if (!db) return [];
  const filters = [eq(academicOptions.active, true)];
  if (category) filters.push(eq(academicOptions.category, category));
  if (parentKey) filters.push(eq(academicOptions.parentKey, parentKey));
  return db.select().from(academicOptions).where(and(...filters)).orderBy(asc(academicOptions.sortOrder), asc(academicOptions.label));
}

export async function upsertAcademicOption(data: typeof academicOptions.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(academicOptions).values(data).onDuplicateKeyUpdate({ set: { label: data.label, active: data.active ?? true, sortOrder: data.sortOrder ?? 0, parentKey: data.parentKey ?? null } });
  const rows = await db.select().from(academicOptions).where(and(eq(academicOptions.category, data.category), eq(academicOptions.optionKey, data.optionKey))).limit(1);
  return rows[0];
}

export async function listDuplicateRules() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(duplicateRules).orderBy(asc(duplicateRules.policyKey));
}

export async function upsertDuplicateRules(data: typeof duplicateRules.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(duplicateRules).values(data).onDuplicateKeyUpdate({ set: { enforceAccountEmailUnique: data.enforceAccountEmailUnique, enforceEmployeePhoneUnique: data.enforceEmployeePhoneUnique, enforceTeacherEmailUnique: data.enforceTeacherEmailUnique, enforceTeacherPhoneUnique: data.enforceTeacherPhoneUnique, updatedBy: data.updatedBy ?? null, updatedAt: new Date() } });
  const rows = await db.select().from(duplicateRules).where(eq(duplicateRules.policyKey, data.policyKey)).limit(1);
  return rows[0];
}

export async function getDuplicateRules(policyKey = "DEFAULT") {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(duplicateRules).where(eq(duplicateRules.policyKey, policyKey)).limit(1);
  return rows[0];
}

export async function listFeatureFlags() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(featureFlags).orderBy(asc(featureFlags.featureKey));
}

export async function setFeatureFlag(featureKey: string, enabled: boolean, updatedBy: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(featureFlags).values({ featureKey, enabled, updatedBy }).onDuplicateKeyUpdate({ set: { enabled, updatedBy, updatedAt: new Date() } });
  const rows = await db.select().from(featureFlags).where(eq(featureFlags.featureKey, featureKey)).limit(1);
  return rows[0];
}

export async function listAbsencePolicies() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(absencePolicies).orderBy(asc(absencePolicies.policyKey));
}

export async function upsertAbsencePolicy(data: typeof absencePolicies.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(absencePolicies).values(data).onDuplicateKeyUpdate({ set: { lateThresholdMinutes: data.lateThresholdMinutes, autoMarkAbsent: data.autoMarkAbsent, active: data.active, updatedBy: data.updatedBy, updatedAt: new Date() } });
  const rows = await db.select().from(absencePolicies).where(eq(absencePolicies.policyKey, data.policyKey)).limit(1);
  return rows[0];
}

export async function isFeatureEnabled(featureKey: string, fallback = true) {
  const db = await getDb();
  if (!db) return fallback;
  const rows = await db.select({ enabled: featureFlags.enabled }).from(featureFlags).where(eq(featureFlags.featureKey, featureKey)).limit(1);
  return rows[0]?.enabled ?? fallback;
}

export async function listTeachers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(teachers).orderBy(asc(teachers.fullName));
}

export function isValidTeacherId(id: unknown): id is number {
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0;
}

export async function getTeacher(id: number) {
  if (!isValidTeacherId(id)) return undefined;
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(teachers).where(eq(teachers.id, id)).limit(1);
  return rows[0];
}

export async function createTeacher(data: InsertTeacher) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  const result = await db.insert(teachers).values(data);
  return getTeacher(Number((result as any).insertId));
}

export async function updateTeacher(id: number, changes: Partial<InsertTeacher>) {
  if (!isValidTeacherId(id)) throw new Error("Invalid teacher identifier");
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.update(teachers).set({ ...changes, updatedAt: new Date() }).where(eq(teachers.id, id));
  return getTeacher(id);
}

export async function listCourses() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(courses).where(eq(courses.active, true)).orderBy(asc(courses.name));
}

export async function createCourse(data: InsertCourse) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  const result = await db.insert(courses).values(data);
  const rows = await db.select().from(courses).where(eq(courses.id, Number((result as any).insertId))).limit(1);
  return rows[0];
}

export async function listRooms(branchId?: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(rooms).where(branchId ? eq(rooms.branchId, branchId) : undefined).orderBy(asc(rooms.name));
}

export async function listLessons(date?: string) {
  const db = await getDb();
  if (!db) return [];
  const query = db.select({ lesson: lessons, teacher: teachers, course: courses }).from(lessons).innerJoin(teachers, eq(lessons.teacherId, teachers.id)).innerJoin(courses, eq(lessons.courseId, courses.id));
  if (date) return query.where(eq(lessons.lessonDate, new Date(`${date}T00:00:00.000Z`))).orderBy(desc(lessons.startTime));
  return query.orderBy(desc(lessons.lessonDate), desc(lessons.startTime));
}

export async function getLesson(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select({ lesson: lessons, teacher: teachers, course: courses }).from(lessons).innerJoin(teachers, eq(lessons.teacherId, teachers.id)).innerJoin(courses, eq(lessons.courseId, courses.id)).where(eq(lessons.id, id)).limit(1);
  return rows[0];
}

export function lessonTimesOverlap(startTime: string, endTime: string, otherStartTime: string, otherEndTime: string) {
  return startTime < otherEndTime && endTime > otherStartTime;
}

export async function findLessonConflict(input: { teacherId: number; roomId?: number | null; lessonDate: Date; startTime: string; endTime: string; excludeId?: number }) {
  const db = await getDb();
  if (!db) return undefined;
  const conditions = [eq(lessons.lessonDate, input.lessonDate), eq(lessons.status, "scheduled" as const), lt(lessons.startTime, input.endTime), gt(lessons.endTime, input.startTime), input.excludeId ? sql`${lessons.id} <> ${input.excludeId}` : undefined].filter(Boolean) as any[];
  const teacherRows = await db.select().from(lessons).where(and(eq(lessons.teacherId, input.teacherId), ...conditions)).limit(1);
  if (teacherRows[0]) return { type: "teacher" as const, lesson: teacherRows[0] };
  if (input.roomId) {
    const roomRows = await db.select().from(lessons).where(and(eq(lessons.roomId, input.roomId), ...conditions)).limit(1);
    if (roomRows[0]) return { type: "room" as const, lesson: roomRows[0] };
  }
  return undefined;
}

export async function createLesson(data: InsertLesson) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  const result = await db.insert(lessons).values(data);
  return getLesson(Number((result as any).insertId));
}

export async function updateLesson(id: number, changes: Partial<InsertLesson>) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.update(lessons).set({ ...changes, updatedAt: new Date() }).where(eq(lessons.id, id));
  return getLesson(id);
}

export async function cancelLessonAndRestoreQuota(id: number, month: string, changes: Partial<InsertLesson>) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db.transaction(async (tx) => {
    const existingRows = await tx.select().from(lessons).where(eq(lessons.id, id)).limit(1);
    const existing = existingRows[0];
    if (!existing) return undefined;
    await tx.update(lessons).set({ ...changes, status: "cancelled", quotaApplied: false, updatedAt: new Date() }).where(eq(lessons.id, id));
    if (existing.quotaApplied) {
      await tx.update(teacherQuotas).set({ usedLessons: sql`greatest(${teacherQuotas.usedLessons} - 1, 0)`, updatedAt: new Date() }).where(and(eq(teacherQuotas.teacherId, existing.teacherId), eq(teacherQuotas.month, month), sql`${teacherQuotas.usedLessons} > 0`));
    }
    return getLesson(id);
  });
}

export async function addStudentToLesson(lessonId: number, studentId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(lessonStudents).values({ lessonId, studentId }).onDuplicateKeyUpdate({ set: { studentId } });
  return { lessonId, studentId };
}

export async function listOpenLessonsForStudent(studentId: string, lessonDate: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ lesson: lessons, teacher: teachers, course: courses }).from(lessonStudents).innerJoin(lessons, eq(lessonStudents.lessonId, lessons.id)).innerJoin(teachers, eq(lessons.teacherId, teachers.id)).innerJoin(courses, eq(lessons.courseId, courses.id)).where(and(eq(lessonStudents.studentId, studentId), eq(lessons.lessonDate, new Date(`${lessonDate}T00:00:00.000Z`)), or(eq(lessons.status, "scheduled"), eq(lessons.status, "in_progress"))));
}

export async function listLessonRoster(lessonId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ enrollment: lessonStudents, student: students, attendance: attendance })
    .from(lessonStudents)
    .innerJoin(students, eq(lessonStudents.studentId, students.studentId))
    .leftJoin(attendance, and(eq(attendance.lessonId, lessonStudents.lessonId), eq(attendance.studentId, lessonStudents.studentId)))
    .where(eq(lessonStudents.lessonId, lessonId));
}

export async function removeStudentFromLesson(lessonId: number, studentId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.delete(lessonStudents).where(and(eq(lessonStudents.lessonId, lessonId), eq(lessonStudents.studentId, studentId)));
  return { lessonId, studentId };
}

export async function addStudentsToLesson(lessonId: number, studentIds: string[]) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  const uniqueStudentIds = Array.from(new Set(studentIds.map((value) => value.trim()).filter(Boolean)));
  if (uniqueStudentIds.length) await db.insert(lessonStudents).values(uniqueStudentIds.map((studentId) => ({ lessonId, studentId }))).onDuplicateKeyUpdate({ set: { studentId: sql`values(studentId)` } });
  return listLessonRoster(lessonId);
}

export async function isStudentLinkedToLesson(lessonId: number, studentId: string) {
  const db = await getDb();
  if (!db) return false;
  const rows = await db.select({ id: lessonStudents.id }).from(lessonStudents).where(and(eq(lessonStudents.lessonId, lessonId), eq(lessonStudents.studentId, studentId))).limit(1);
  return Boolean(rows[0]);
}

export async function createAttendanceForLesson(data: InsertAttendance, teacherId: number, month: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db.transaction(async (tx) => {
    const lessonId = data.lessonId;
    if (!lessonId) throw new Error("Lesson is required for lesson attendance.");
    const lessonRows = await tx.select({ id: lessons.id }).from(lessons).where(eq(lessons.id, lessonId)).limit(1);
    if (!lessonRows[0]) throw new Error("Lesson is not available.");
    const claim = await tx.update(lessons).set({ quotaApplied: true, updatedAt: new Date() }).where(and(eq(lessons.id, lessonId), eq(lessons.quotaApplied, false)));
    if ((claim as any).affectedRows) {
      const quotaRows = await tx.select().from(teacherQuotas).where(and(eq(teacherQuotas.teacherId, teacherId), eq(teacherQuotas.month, month))).limit(1);
      const quota = quotaRows[0];
      if (!quota) throw new Error("Teacher quota is not configured.");
      const quotaResult = await tx.update(teacherQuotas).set({ usedLessons: sql`${teacherQuotas.usedLessons} + 1`, updatedAt: new Date() }).where(and(eq(teacherQuotas.id, quota.id), sql`${teacherQuotas.usedLessons} < ${teacherQuotas.monthlyLimit} + ${teacherQuotas.extraLessons}`));
      if (!(quotaResult as any).affectedRows) throw new Error("Teacher monthly quota is exhausted.");
    }
    await tx.insert(attendance).values(data);
    const rows = await tx.select().from(attendance).where(eq(attendance.attendanceKey, data.attendanceKey)).limit(1);
    return rows[0];
  });
}

export async function listTeacherAssignments(teacherId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ assignment: teacherAssignments, course: courses }).from(teacherAssignments).innerJoin(courses, eq(teacherAssignments.courseId, courses.id)).where(eq(teacherAssignments.teacherId, teacherId)).orderBy(asc(courses.name));
}

export async function createTeacherAssignment(data: typeof teacherAssignments.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(teacherAssignments).values(data).onDuplicateKeyUpdate({ set: { section: data.section ?? null } });
  return listTeacherAssignments(data.teacherId);
}

export async function listTeacherSchedules(teacherId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(teacherSchedules).where(eq(teacherSchedules.teacherId, teacherId)).orderBy(asc(teacherSchedules.dayOfWeek), asc(teacherSchedules.startTime));
}

export async function listAttendanceSelectionCandidates(studentId: string, lessonDate: string) {
  const db = await getDb();
  if (!db) return { student: undefined, subjects: [], teachers: [], schedules: [], lessons: [] };
  const studentRows = await db.select().from(students).where(eq(students.studentId, studentId.trim())).limit(1);
  const student = studentRows[0];
  if (!student || student.registrationStatus !== "active") return { student: undefined, subjects: [], teachers: [], schedules: [], lessons: [] };
  const academicFilters = [eq(teacherAssignments.educationalStage, student.educationalStage || "")];
  if (student.grade) academicFilters.push(eq(teacherAssignments.grade, student.grade));
  if (student.educationSystem) academicFilters.push(eq(teacherAssignments.educationSystem, student.educationSystem));
  if (student.academicTrack) academicFilters.push(eq(teacherAssignments.academicTrack, student.academicTrack));
  const assignmentRows = await db.select({ assignment: teacherAssignments, teacher: teachers, course: courses }).from(teacherAssignments).innerJoin(teachers, eq(teacherAssignments.teacherId, teachers.id)).innerJoin(courses, eq(teacherAssignments.courseId, courses.id)).where(and(eq(teachers.accountStatus, "active"), eq(courses.active, true), ...academicFilters));
  const teacherIds = Array.from(new Set(assignmentRows.map((row) => row.teacher.id)));
  const courseIds = Array.from(new Set(assignmentRows.map((row) => row.course.id)));
  const dayOfWeek = new Date(`${lessonDate}T12:00:00Z`).getUTCDay();
  const schedules = teacherIds.length ? await db.select().from(teacherSchedules).where(and(inArray(teacherSchedules.teacherId, teacherIds), eq(teacherSchedules.dayOfWeek, dayOfWeek), eq(teacherSchedules.active, true))).orderBy(asc(teacherSchedules.startTime)) : [];
  const lessonRows = teacherIds.length && courseIds.length ? await db.select({ lesson: lessons, teacher: teachers, course: courses }).from(lessons).innerJoin(teachers, eq(lessons.teacherId, teachers.id)).innerJoin(courses, eq(lessons.courseId, courses.id)).where(and(eq(lessons.lessonDate, new Date(`${lessonDate}T00:00:00.000Z`)), inArray(lessons.teacherId, teacherIds), inArray(lessons.courseId, courseIds), sql`${lessons.status} <> 'cancelled'`)).orderBy(asc(lessons.startTime)) : [];
  return {
    student: { studentId: student.studentId, fullName: student.fullName, educationalStage: student.educationalStage, grade: student.grade, educationSystem: student.educationSystem, academicTrack: student.academicTrack },
    subjects: assignmentRows.map((row) => ({ id: row.course.id, name: row.course.name })).filter((row, index, rows) => rows.findIndex((candidate) => candidate.id === row.id) === index),
    teachers: assignmentRows.map((row) => ({ id: row.teacher.id, fullName: row.teacher.fullName, courseId: row.course.id })).filter((row, index, rows) => rows.findIndex((candidate) => candidate.id === row.id && candidate.courseId === row.courseId) === index),
    schedules,
    lessons: lessonRows.map((row) => ({ ...row.lesson, teacher: row.teacher, course: row.course })),
  };
}

export async function createTeacherSchedule(data: typeof teacherSchedules.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  const result = await db.insert(teacherSchedules).values(data);
  const rows = await db.select().from(teacherSchedules).where(eq(teacherSchedules.id, Number((result as any).insertId))).limit(1);
  return rows[0];
}

export function calculateRemainingQuota(monthlyLimit: number, extraLessons: number, usedLessons: number) {
  return Math.max(monthlyLimit + extraLessons - usedLessons, 0);
}

export async function getTeacherQuota(teacherId: number, month: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(teacherQuotas).where(and(eq(teacherQuotas.teacherId, teacherId), eq(teacherQuotas.month, month))).limit(1);
  const quota = rows[0];
  return quota ? { ...quota, remainingLessons: calculateRemainingQuota(quota.monthlyLimit, quota.extraLessons, quota.usedLessons) } : undefined;
}

export async function upsertTeacherQuota(data: typeof teacherQuotas.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  await db.insert(teacherQuotas).values(data).onDuplicateKeyUpdate({ set: { monthlyLimit: data.monthlyLimit, extraLessons: data.extraLessons } });
  return getTeacherQuota(data.teacherId, data.month);
}

export async function consumeTeacherQuota(teacherId: number, month: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db.transaction(async (tx) => {
    const quotaRows = await tx.select().from(teacherQuotas).where(and(eq(teacherQuotas.teacherId, teacherId), eq(teacherQuotas.month, month))).limit(1);
    const quota = quotaRows[0];
    if (!quota) throw new Error("Teacher quota is not configured.");
    const result = await tx.update(teacherQuotas).set({ usedLessons: sql`${teacherQuotas.usedLessons} + 1`, updatedAt: new Date() }).where(and(eq(teacherQuotas.id, quota.id), sql`${teacherQuotas.usedLessons} < ${teacherQuotas.monthlyLimit} + ${teacherQuotas.extraLessons}`));
    if (!(result as any).affectedRows) throw new Error("Teacher monthly quota is exhausted.");
    return getTeacherQuota(teacherId, month);
  });
}
