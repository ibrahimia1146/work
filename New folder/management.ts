import { TRPCError } from "@trpc/server";
import {
  randomBytes,
  randomInt,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { router, protectedProcedure } from "./_core/trpc";
import type { TrpcContext } from "./_core/context";
import * as db from "./db";
import * as educationDb from "./educationDb";
import {
  DEFAULT_ATTENDANCE_PERMISSIONS,
  DEFAULT_GENERAL_ADMIN_PERMISSIONS,
  DEFAULT_MANAGER_PERMISSIONS,
  DEFAULT_MASTER_ADMIN_PERMISSIONS,
  DEFAULT_REPORTS_PERMISSIONS,
  DEFAULT_SCANNER_PERMISSIONS,
  DEFAULT_STUDENT_PERMISSIONS,
  DEFAULT_STAFF_PERMISSIONS,
  DEFAULT_TEACHER_PERMISSIONS,
  PERMISSIONS,
  normalizeStudentId,
  type Permission,
} from "../shared/eduHub";
import {
  isValidEgyptianPhone,
  isValidStudentFullName,
  isValidEmployeeUsername,
  normalizeEmployeeUsername,
  normalizeEgyptianPhone,
  normalizeEmail,
  EMPLOYEE_PASSWORD_ERROR,
  isValidEmployeePassword,
} from "../shared/validation";
import { requireFeature } from "./featureGate";

export const permissionSchema = z.enum(PERMISSIONS);

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, encoded: string) {
  const [salt, expectedHex] = encoded.split(":");
  if (!salt || !expectedHex) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}

const temporaryPasswordAlphabet =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";

export function generateTemporaryPassword(length = 16) {
  const required = ["A", "a", "2", "!"];
  const remaining = Array.from(
    { length: Math.max(length - required.length, 0) },
    () => temporaryPasswordAlphabet[randomInt(temporaryPasswordAlphabet.length)]
  );
  const characters = [...required, ...remaining];
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [characters[index], characters[swapIndex]] = [
      characters[swapIndex],
      characters[index],
    ];
  }
  return characters.join("");
}

function safeEmployee<T extends { passwordHash?: unknown }>(
  employee: T | undefined
) {
  if (!employee) return employee;
  const { passwordHash: _passwordHash, ...safe } = employee;
  return safe;
}

function parseStoredPermissions(value: string): Permission[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((permission): permission is Permission =>
          PERMISSIONS.includes(permission as Permission)
        )
      : [];
  } catch {
    return [];
  }
}

async function actorPermissions(ctx: TrpcContext) {
  if (!ctx.user) return new Set<Permission>();
  if (ctx.user.role === "platform_owner")
    return new Set<Permission>(PERMISSIONS);
  if (ctx.user.role === "admin")
    return new Set<Permission>(
      PERMISSIONS.filter(permission => !permission.startsWith("PLATFORM_"))
    );
  const employee = await db.getEmployeeByUserId(ctx.user.id);
  if (!employee || employee.status !== "active") return new Set<Permission>();
  return new Set<Permission>(parseStoredPermissions(employee.permissions));
}

const permissionFeatureMap: Partial<Record<Permission, string>> = {
  VIEW_STUDENTS: "students",
  VIEW_STUDENT_DETAILS: "students",
  CREATE_STUDENT: "student_registration",
  EDIT_STUDENT: "students",
  DELETE_STUDENT: "students",
  SCAN_STUDENTS: "student_lookup",
  VIEW_SCAN: "scan",
  USE_SCAN: "scan",
  MANAGE_STUDENT_QR: "student_lookup",
  VIEW_SCAN_LOGS: "scan_logs",
  START_ATTENDANCE: "attendance_register",
  END_ATTENDANCE: "attendance_register",
  VIEW_ATTENDANCE_SESSIONS: "attendance_register",
  CENTER_ENTRY: "attendance_register",
  CENTER_EXIT: "attendance_register",
  VIEW_CENTER_ENTRIES: "attendance_register",
  MANAGE_ATTENDANCE_NOTIFICATIONS: "attendance_reports",
  VIEW_DASHBOARD: "dashboard",
  VIEW_STATISTICS: "dashboard",
  VIEW_REPORTS: "attendance_reports",
  EXPORT_REPORTS: "attendance_reports",
  VIEW_ATTENDANCE: "attendance_history",
  CREATE_ATTENDANCE: "attendance_register",
  EDIT_ATTENDANCE: "attendance_history",
  DELETE_ATTENDANCE: "attendance_history",
  VIEW_ATTENDANCE_REPORTS: "attendance_reports",
  SYNC_OFFLINE_ATTENDANCE: "attendance_register",
  VIEW_EMPLOYEES: "employees",
  CREATE_EMPLOYEES: "employees",
  EDIT_EMPLOYEES: "employees",
  DELETE_EMPLOYEES: "employees",
  MANAGE_PERMISSIONS: "employees",
  SYSTEM_SETTINGS: "settings",
  SECURITY_SETTINGS: "security",
  VIEW_TEACHERS: "teachers",
  CREATE_TEACHERS: "teachers",
  EDIT_TEACHERS: "teachers",
  VIEW_LESSONS: "lessons",
  CREATE_LESSONS: "lessons",
  EDIT_LESSONS: "lessons",
  VIEW_COURSES: "lessons",
  MANAGE_COURSES: "lessons",
  VIEW_QUOTAS: "lessons",
  MANAGE_QUOTAS: "lessons",
  VIEW_OFFERS: "subscriptions",
};

async function assertPermissionsFeatureAccess(
  ctx: TrpcContext,
  permissions: Permission[],
  branchIds: number[] = []
) {
  const featureKeys = Array.from(
    new Set(
      permissions
        .map(permission => permissionFeatureMap[permission])
        .filter((key): key is string => Boolean(key))
    )
  );
  for (const featureKey of featureKeys) {
    if (branchIds.length) {
      for (const branchId of branchIds)
        await requireFeature(ctx, featureKey, { branchId });
    } else {
      await requireFeature(ctx, featureKey);
    }
  }
}

export function withPermission(permission: Permission) {
  return protectedProcedure.use(async ({ ctx, next }) => {
    if (ctx.user.role === "platform_owner") return next();
    const permissions = await actorPermissions(ctx);
    if (!permissions.has(permission))
      throw new TRPCError({
        code: "FORBIDDEN",
        message: `Missing permission: ${permission}`,
      });
    const featureKey = permissionFeatureMap[permission];
    if (featureKey) await requireFeature(ctx, featureKey);
    return next();
  });
}

export function withAnyPermission(...required: Permission[]) {
  return protectedProcedure.use(async ({ ctx, next }) => {
    const permissions = await actorPermissions(ctx);
    if (ctx.user.role === "platform_owner") return next();
    const available = required.filter(permission =>
      permissions.has(permission)
    );
    if (!available.length)
      throw new TRPCError({
        code: "FORBIDDEN",
        message: `Missing permission: ${required.join(" or ")}`,
      });
    let lastFeatureError: unknown;
    for (const permission of available) {
      const featureKey = permissionFeatureMap[permission];
      if (!featureKey) return next();
      try {
        await requireFeature(ctx, featureKey);
        return next();
      } catch (error) {
        lastFeatureError = error;
        /* try another permitted feature */
      }
    }
    if (lastFeatureError instanceof TRPCError) throw lastFeatureError;
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "الميزة غير مفعلة لهذه المؤسسة",
    });
  });
}

export async function assertEmployeeBranchAccess(
  ctx: TrpcContext,
  branchId: number | null | undefined
) {
  if (
    !branchId ||
    !ctx.user ||
    ctx.user.role === "platform_owner" ||
    ctx.user.role === "admin"
  )
    return;
  const employee = await db.getEmployeeByUserId(ctx.user.id);
  if (!employee || !(await db.employeeHasBranchAccess(employee.id, branchId)))
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "لا تملك صلاحية الوصول إلى هذا الفرع",
    });
}

async function audit(
  ctx: TrpcContext,
  action: string,
  entityType: string,
  entityId: string | undefined,
  details: unknown
) {
  if (!ctx.user)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    });
  await db.createAuditLog({
    actorUserId: ctx.user.id,
    actorName: ctx.user.name || "Unknown",
    action,
    entityType,
    entityId,
    details: JSON.stringify(details),
  });
}

export function shouldAutoMarkScheduledAbsence(input: {
  policy: {
    active: boolean;
    autoMarkAbsent: boolean;
    lateThresholdMinutes: number;
  };
  lessonEnd: Date;
  now: Date;
}) {
  return (
    input.policy.active &&
    input.policy.autoMarkAbsent &&
    input.now.getTime() >=
      input.lessonEnd.getTime() + input.policy.lateThresholdMinutes * 60_000
  );
}

export function buildAbsentAttendanceData(input: {
  studentId: string;
  studentName: string;
  date: Date;
  day: string;
  now: Date;
  operator: string;
  attendanceKey: string;
  lessonId: number;
  teacherId: number;
  courseId: number;
  section?: string | null;
  priceSnapshot?: string | null;
}) {
  return {
    studentId: input.studentId,
    studentName: input.studentName,
    date: input.date,
    day: input.day,
    checkInTime: input.now,
    time: input.now,
    status: "absent" as const,
    lateMinutes: 0,
    operator: input.operator,
    device: "manual",
    attendanceKey: input.attendanceKey,
    lessonId: input.lessonId,
    teacherId: input.teacherId,
    courseId: input.courseId,
    section: input.section,
    priceSnapshot: input.priceSnapshot,
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export const employeeRoleSchema = z.enum([
  "scanner",
  "attendance",
  "reports",
  "staff",
  "manager",
  "teacher",
  "student",
  "general_admin",
  "admin",
  "master_admin",
]);

const optionalEgyptianPhone = z
  .string()
  .trim()
  .max(30)
  .transform(normalizeEgyptianPhone)
  .refine(
    value => !value || isValidEgyptianPhone(value),
    "رقم الهاتف المصري غير صحيح"
  )
  .optional();
const optionalEmail = z
  .string()
  .trim()
  .email("البريد الإلكتروني غير صحيح")
  .transform(normalizeEmail)
  .optional();
const studentFields = z.object({
  studentId: z
    .string()
    .transform(normalizeStudentId)
    .pipe(z.string().min(1).max(50)),
  fullName: z
    .string()
    .trim()
    .min(3)
    .max(255)
    .refine(isValidStudentFullName, "برجاء إدخال اسم الطالب رباعي"),
  phone: optionalEgyptianPhone,
  parentPhone: optionalEgyptianPhone,
  email: optionalEmail,
  educationalStage: z.string().trim().max(50),
  grade: z.string().trim().max(100),
  educationSystem: z.string().trim().max(100),
  academicTrack: z.string().trim().max(100),
  idScanData: z.string().max(100000).optional(),
});

const CAIRO_TIME_ZONE = "Africa/Cairo";

function cairoDateParts(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find(part => part.type === type)?.value || "";
  const date = `${value("year")}-${value("month")}-${value("day")}`;
  const day = new Intl.DateTimeFormat("ar-EG", {
    timeZone: CAIRO_TIME_ZONE,
    weekday: "long",
  }).format(now);
  return { date, day };
}

function cairoOffsetMs(instant: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find(part => part.type === type)?.value || 0);
  return (
    Date.UTC(
      value("year"),
      value("month") - 1,
      value("day"),
      value("hour"),
      value("minute"),
      value("second"),
      instant.getUTCMilliseconds()
    ) - instant.getTime()
  );
}

export function cairoDayBounds(date: string) {
  const nominalStart = new Date(`${date}T00:00:00.000Z`);
  const start = new Date(nominalStart.getTime() - cairoOffsetMs(nominalStart));
  const nominalEnd = new Date(`${date}T23:59:59.999Z`);
  const end = new Date(nominalEnd.getTime() - cairoOffsetMs(nominalEnd) + 1);
  return { start, end };
}

function cairoClockMinutes(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TIME_ZONE,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find(part => part.type === type)?.value || 0);
  return value("hour") * 60 + value("minute");
}

function monthForCairoDate(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find(part => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}`;
}

function isDuplicateError(error: unknown) {
  return /duplicate|er_dup_entry|1062/i.test(
    String((error as { code?: string; message?: string })?.code || "") +
      " " +
      String((error as { message?: string })?.message || error)
  );
}

export const managementRouter = router({
  students: router({
    list: withPermission("VIEW_STUDENTS")
      .input(
        z.object({
          search: z.string().trim().default(""),
          limit: z.number().int().min(1).max(100).default(50),
          offset: z.number().int().min(0).default(0),
        })
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "students");
        return input.search
          ? db.searchStudents(input.search, input.limit)
          : db.listStudents(input.limit, input.offset);
      }),
    get: withPermission("VIEW_STUDENT_DETAILS")
      .input(z.object({ studentId: z.string().trim().min(1) }))
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "students");
        return db.getStudentByStudentId(input.studentId);
      }),
    create: withPermission("CREATE_STUDENT")
      .input(studentFields)
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "student_registration");
        try {
          const student = await db.createStudent({
            ...input,
            registrationStatus: "active",
          });
          const qr = await db.issueStudentQrToken(input.studentId);
          await audit(ctx, "CREATE_STUDENT", "student", input.studentId, {
            fullName: input.fullName,
            qrId: qr.record?.id,
          });
          return { student, qrToken: qr.token };
        } catch (error: any) {
          if (
            String(error?.message || "")
              .toLowerCase()
              .includes("duplicate")
          )
            throw new TRPCError({
              code: "CONFLICT",
              message: "Student ID already exists.",
            });
          throw error;
        }
      }),
    update: withPermission("EDIT_STUDENT")
      .input(
        studentFields.partial().extend({ studentId: z.string().trim().min(1) })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "students");
        const { studentId, ...changes } = input;
        const student = await db.updateStudentById(studentId, changes);
        await audit(ctx, "EDIT_STUDENT", "student", studentId, changes);
        return student;
      }),
    remove: withPermission("DELETE_STUDENT")
      .input(z.object({ studentId: z.string().trim().min(1) }))
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "students");
        await db.deleteStudentById(input.studentId);
        await audit(ctx, "DELETE_STUDENT", "student", input.studentId, {});
        return { success: true };
      }),
  }),
  employees: router({
    list: withPermission("VIEW_EMPLOYEES").query(() => db.listEmployees()),
    create: withPermission("CREATE_EMPLOYEES")
      .input(
        z.object({
          name: z
            .string()
            .trim()
            .min(3)
            .max(255)
            .refine(isValidStudentFullName, "برجاء إدخال الاسم رباعي"),
          username: z
            .string()
            .trim()
            .min(3, "اسم المستخدم يجب أن يكون 3 أحرف على الأقل")
            .max(120, "اسم المستخدم طويل جدًا")
            .refine(
              isValidEmployeeUsername,
              "اسم المستخدم يجب أن يحتوي على أحرف إنجليزية أو أرقام أو . _ - فقط"
            ),
          email: optionalEmail,
          phone: optionalEgyptianPhone,
          password: z
            .string()
            .refine(isValidEmployeePassword, EMPLOYEE_PASSWORD_ERROR),
          role: employeeRoleSchema.default("staff"),
          permissions: z
            .array(permissionSchema)
            .default([...DEFAULT_STAFF_PERMISSIONS]),
          status: z
            .enum(["active", "inactive", "disabled", "suspended", "locked"])
            .default("active"),
          branchIds: z.array(z.number().int().positive()).max(100).default([]),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (
          (input.role === "admin" || input.role === "master_admin") &&
          ctx.user.role !== "admin"
        )
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Only the Super Admin can create admin employees.",
          });
        const normalizedPermissions = normalizeEmployeePermissions(
          input.role,
          input.permissions
        );
        await assertPermissionsFeatureAccess(
          ctx,
          normalizedPermissions,
          input.branchIds
        );
        const duplicatePolicy = await educationDb.getDuplicateRules();
        if (
          duplicatePolicy?.enforceAccountEmailUnique &&
          input.email &&
          (await db.findDuplicateAccountEmail(input.email))
        )
          throw new TRPCError({
            code: "CONFLICT",
            message: "البريد الإلكتروني مستخدم بالفعل",
          });
        if (
          duplicatePolicy?.enforceEmployeePhoneUnique &&
          input.phone &&
          (await db.findDuplicateEmployeePhone(input.phone))
        )
          throw new TRPCError({
            code: "CONFLICT",
            message: "رقم هاتف الموظف مستخدم بالفعل",
          });
        const username = normalizeEmployeeUsername(input.username);
        const openId = `employee:${username}`;
        const userAccountStatus =
          input.status === "active"
            ? "active"
            : input.status === "suspended"
              ? "suspended"
              : "disabled";
        await db.upsertUser({
          openId,
          name: input.name,
          email: input.email || null,
          loginMethod: "employee",
          role: "user",
          accountStatus: userAccountStatus,
        });
        const user = await db.getUserByOpenId(openId);
        if (!user)
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Employee user could not be created.",
          });
        const employee = await db.createEmployee({
          userId: user.id,
          username,
          phone: input.phone,
          passwordHash: hashPassword(input.password),
          role: input.role,
          permissions: JSON.stringify(normalizedPermissions),
          status: input.status,
          mustChangePassword: true,
          createdBy: ctx.user.id,
        });
        if (employee?.id && input.branchIds.length)
          await db.replaceEmployeeBranchAccess(employee.id, input.branchIds);
        await audit(ctx, "CREATE_EMPLOYEE", "employee", String(employee?.id), {
          username,
          role: input.role,
          branchCount: input.branchIds.length,
        });
        return {
          employee: safeEmployee(employee),
          temporaryPassword: input.password,
        };
      }),
    update: withPermission("EDIT_EMPLOYEES")
      .input(
        z.object({
          id: z.number().int().positive(),
          name: z
            .string()
            .trim()
            .min(3)
            .max(255)
            .refine(isValidStudentFullName, "برجاء إدخال الاسم رباعي")
            .optional(),
          phone: optionalEgyptianPhone,
          role: employeeRoleSchema.optional(),
          permissions: z.array(permissionSchema).optional(),
          status: z
            .enum(["active", "inactive", "disabled", "suspended", "locked"])
            .optional(),
          branchIds: z.array(z.number().int().positive()).max(100).optional(),
          password: z
            .string()
            .min(8)
            .regex(
              /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
              "كلمة المرور يجب أن تحتوي على حرف كبير وحرف صغير ورقم"
            )
            .optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const employee = (await db.listEmployees()).find(
          item => item.id === input.id
        );
        if (!employee)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Employee not found.",
          });
        if (employee.userId === ctx.user.id && input.permissions)
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You cannot change your own permissions.",
          });
        if (
          (input.role === "admin" || input.role === "master_admin") &&
          ctx.user.role !== "admin"
        )
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Only the Super Admin can assign the admin role.",
          });
        const changes: any = { ...input };
        delete changes.id;
        if (input.name !== undefined) {
          await db.updateUserById(employee.userId, { name: input.name });
          delete changes.name;
        }
        const effectiveRole = input.role ?? employee.role;
        const effectivePermissions = input.permissions
          ? normalizeEmployeePermissions(effectiveRole, input.permissions)
          : input.role
            ? defaultPermissionsForRole(effectiveRole)
            : parseStoredPermissions(employee.permissions);
        if (input.permissions || input.role || input.branchIds)
          await assertPermissionsFeatureAccess(
            ctx,
            effectivePermissions,
            input.branchIds ?? []
          );
        if (input.permissions)
          changes.permissions = JSON.stringify(effectivePermissions);
        if (input.role === "scanner")
          changes.permissions = JSON.stringify(DEFAULT_SCANNER_PERMISSIONS);
        if (input.role === "attendance")
          changes.permissions = JSON.stringify(DEFAULT_ATTENDANCE_PERMISSIONS);
        if (input.role === "reports")
          changes.permissions = JSON.stringify(DEFAULT_REPORTS_PERMISSIONS);
        const duplicatePolicy = await educationDb.getDuplicateRules();
        if (
          duplicatePolicy?.enforceEmployeePhoneUnique &&
          input.phone &&
          (await db.findDuplicateEmployeePhone(input.phone, input.id))
        )
          throw new TRPCError({
            code: "CONFLICT",
            message: "رقم هاتف الموظف مستخدم بالفعل",
          });
        if (input.password) changes.passwordHash = hashPassword(input.password);
        delete changes.password;
        delete changes.branchIds;
        const updated = await db.updateEmployee(input.id, changes);
        if (input.branchIds)
          await db.replaceEmployeeBranchAccess(input.id, input.branchIds);
        await audit(ctx, "UPDATE_EMPLOYEE", "employee", String(input.id), {
          reason: "ADMIN_UPDATE",
          old: employee,
          new: { ...changes, passwordHash: undefined },
          branchIds: input.branchIds,
          branchCount: input.branchIds?.length,
        });
        return safeEmployee(updated);
      }),
    resetPassword: withPermission("EDIT_EMPLOYEES")
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const employee = await db.getEmployeeById(input.id);
        if (!employee)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Employee not found.",
          });
        const temporaryPassword = generateTemporaryPassword();
        const updated = await db.updateEmployee(input.id, {
          passwordHash: hashPassword(temporaryPassword),
          mustChangePassword: true,
          failedLoginAttempts: 0,
          lockedUntil: null,
          status: "active",
          sessionVersion: employee.sessionVersion + 1,
        });
        await db.revokeEmployeeSessions(input.id);
        await db.updateUserById(employee.userId, { accountStatus: "active" });
        await audit(
          ctx,
          "RESET_EMPLOYEE_PASSWORD",
          "employee",
          String(input.id),
          {
            reason: "ADMIN_REQUEST",
            forcedChange: true,
            sessionsRevoked: true,
          }
        );
        return { employee: safeEmployee(updated), temporaryPassword };
      }),
    forcePasswordChange: withPermission("EDIT_EMPLOYEES")
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const employee = await db.getEmployeeById(input.id);
        if (!employee)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Employee not found.",
          });
        const updated = await db.updateEmployeeLoginState(input.id, {
          mustChangePassword: true,
        });
        await audit(
          ctx,
          "FORCE_EMPLOYEE_PASSWORD_CHANGE",
          "employee",
          String(input.id),
          {
            reason: "ADMIN_REQUEST",
          }
        );
        return safeEmployee(updated);
      }),
    unlock: withPermission("EDIT_EMPLOYEES")
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const employee = await db.getEmployeeById(input.id);
        if (!employee)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Employee not found.",
          });
        const updated = await db.updateEmployeeLoginState(input.id, {
          status: "active",
          failedLoginAttempts: 0,
          lockedUntil: null,
        });
        await db.updateUserById(employee.userId, { accountStatus: "active" });
        await audit(
          ctx,
          "UNLOCK_EMPLOYEE_ACCOUNT",
          "employee",
          String(input.id),
          {
            reason: "ADMIN_REQUEST",
          }
        );
        return safeEmployee(updated);
      }),
    loginHistory: withPermission("VIEW_EMPLOYEES")
      .input(
        z.object({
          employeeId: z.number().int().positive(),
          limit: z.number().int().positive().max(100).default(50),
        })
      )
      .query(({ input }) =>
        db.listEmployeeLoginHistory(input.employeeId, input.limit)
      ),
    activeSessions: withPermission("VIEW_EMPLOYEES")
      .input(z.object({ employeeId: z.number().int().positive() }))
      .query(({ input }) => db.listActiveEmployeeSessions(input.employeeId)),
    revokeSessions: withPermission("EDIT_EMPLOYEES")
      .input(z.object({ employeeId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        await db.revokeEmployeeSessions(input.employeeId);
        await audit(
          ctx,
          "REVOKE_EMPLOYEE_SESSIONS",
          "employee",
          String(input.employeeId),
          { reason: "ADMIN_REQUEST" }
        );
        return { success: true };
      }),
    remove: withPermission("DELETE_EMPLOYEES")
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const employee = (await db.listEmployees()).find(
          item => item.id === input.id
        );
        if (employee?.userId === ctx.user.id)
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You cannot delete your own account.",
          });
        await db.deleteEmployee(input.id);
        await audit(ctx, "DELETE_EMPLOYEE", "employee", String(input.id), {
          reason: "ADMIN_DELETE",
          old: employee,
        });
        return { success: true };
      }),
  }),
  scanner: router({
    lookup: withPermission("SCAN_STUDENTS")
      .input(z.object({ studentId: z.string().trim().min(1).max(50) }))
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "student_lookup");
        const student = await db.getStudentByStudentId(input.studentId);
        return { found: Boolean(student), student: student ?? null };
      }),
  }),
  attendance: router({
    selection: withPermission("CREATE_ATTENDANCE")
      .input(
        z
          .object({
            studentId: z
              .string()
              .transform(normalizeStudentId)
              .pipe(z.string().min(1).max(50)),
            lessonDate: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
          })
          .optional()
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance");
        const now = new Date();
        const { date } = cairoDateParts(now);
        return educationDb.listAttendanceSelectionCandidates(
          input?.studentId || "",
          input?.lessonDate || date
        );
      }),
    checkIn: withPermission("CREATE_ATTENDANCE")
      .input(
        z.object({
          studentId: z
            .string()
            .transform(value =>
              value.startsWith("EDUQR:")
                ? value.trim()
                : normalizeStudentId(value)
            )
            .pipe(z.string().min(1).max(240)),
          source: z.enum(["camera", "hardware", "manual"]).default("manual"),
          lessonId: z.number().int().positive().optional(),
          attendanceSessionId: z.number().int().positive().optional(),
          teacherId: z.number().int().positive().optional(),
          courseId: z.number().int().positive().optional(),
          idempotencyKey: z.string().trim().max(180).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance");
        const now = new Date();
        const { date, day } = cairoDateParts(now);
        const student = input.studentId.startsWith("EDUQR:")
          ? await db.resolveStudentByQrValue(input.studentId)
          : await db.getStudentByStudentId(input.studentId);
        if (!student) {
          await db.createQrScanLog({
            scannedBy: ctx.user.id,
            scanType: "attendance",
            result: "rejected",
            failureReason: "STUDENT_NOT_FOUND",
            timestamp: now,
            deviceInfo: input.source,
          });
          await db.createScanLog({
            studentId: input.studentId,
            attendanceStatus: "rejected",
            scanTime: now,
            operator: ctx.user.name || "Unknown",
            scannerType: input.source,
            notes: "STUDENT_NOT_FOUND",
          });
          await audit(ctx, "REJECT_ATTENDANCE", "attendance", input.studentId, {
            reason: "STUDENT_NOT_FOUND",
            source: input.source,
            date,
          });
          return {
            status: "rejected" as const,
            message: "الطالب غير مسجل",
            student: null,
            attendance: null,
            serverTimestamp: now,
            date,
            day,
          };
        }
        const subscription = await db.getStudentSubscriptionAccess(
          student.studentId,
          now,
          student.subscriptionStatus || "active"
        );
        const allowExpiredSubscription = await educationDb.isFeatureEnabled(
          "ALLOW_EXPIRED_SUBSCRIPTION_ATTENDANCE",
          false
        );
        if (subscription.status === "expired" && !allowExpiredSubscription) {
          await db.createQrScanLog({
            studentId: student.studentId,
            scannedBy: ctx.user.id,
            sessionId: input.attendanceSessionId,
            scanType: "attendance",
            result: "rejected",
            failureReason: "SUBSCRIPTION_EXPIRED",
            timestamp: now,
            deviceInfo: input.source,
          });
          await db.createScanLog({
            studentId: student.studentId,
            studentName: student.fullName,
            attendanceStatus: "rejected",
            subscriptionStatus: "expired",
            scanTime: now,
            operator: ctx.user.name || "Unknown",
            scannerType: input.source,
            notes: "SUBSCRIPTION_EXPIRED",
          });
          await audit(
            ctx,
            "REJECT_ATTENDANCE_EXPIRED_SUBSCRIPTION",
            "attendance",
            student.studentId,
            {
              source: input.source,
              date,
              subscriptionEndsAt: subscription.expiresAt,
            }
          );
          return {
            status: "rejected" as const,
            message: "اشتراك الطالب منتهي",
            student,
            attendance: null,
            serverTimestamp: now,
            date,
            day,
            subscriptionStatus: subscription.status,
            subscriptionExpiresAt: subscription.expiresAt,
          };
        }
        const openLessons = !input.lessonId
          ? await educationDb.listOpenLessonsForStudent(student.studentId, date)
          : [];
        if (!input.lessonId && openLessons.length > 1)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "لدى الطالب أكثر من حصة مفتوحة، اختر الحصة أولًا",
          });
        const resolvedLessonId = input.lessonId ?? openLessons[0]?.lesson.id;
        const attendanceDate = new Date(`${date}T00:00:00.000Z`);
        const lesson = resolvedLessonId
          ? await educationDb.getLesson(resolvedLessonId)
          : undefined;
        let attendanceGracePeriod = lesson?.lesson.gracePeriod ?? 0;
        if (input.attendanceSessionId) {
          const attendanceSession = await db.getAttendanceSession(
            input.attendanceSessionId
          );
          if (
            !attendanceSession ||
            attendanceSession.session.status !== "open" ||
            attendanceSession.lesson.id !== resolvedLessonId
          ) {
            await db.createQrScanLog({
              studentId: student.studentId,
              scannedBy: ctx.user.id,
              sessionId: input.attendanceSessionId,
              scanType: "attendance",
              result: "rejected",
              failureReason: "SESSION_CLOSED_OR_MISMATCH",
              timestamp: now,
              deviceInfo: input.source,
            });
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "جلسة الحضور غير مفتوحة أو لا تطابق الحصة",
            });
          }
          attendanceGracePeriod = attendanceSession.session.gracePeriod;
        }
        if (lesson)
          await assertEmployeeBranchAccess(ctx, lesson.lesson.branchId);
        if (
          resolvedLessonId &&
          (!lesson ||
            lesson.lesson.status === "cancelled" ||
            !(await educationDb.isStudentLinkedToLesson(
              resolvedLessonId,
              student.studentId
            )))
        ) {
          await db.createScanLog({
            studentId: student.studentId,
            studentName: student.fullName,
            attendanceStatus: "rejected",
            scanTime: now,
            operator: ctx.user.name || "Unknown",
            scannerType: input.source,
            notes: "LESSON_NOT_AVAILABLE_OR_STUDENT_NOT_LINKED",
          });
          await audit(
            ctx,
            "REJECT_ATTENDANCE",
            "attendance",
            student.studentId,
            {
              reason: "LESSON_NOT_AVAILABLE_OR_STUDENT_NOT_LINKED",
              lessonId: resolvedLessonId,
              date,
            }
          );
          return {
            status: "rejected" as const,
            message: "الطالب غير مرتبط بهذه الحصة",
            student,
            attendance: null,
            serverTimestamp: now,
            date,
            day,
          };
        }
        if (lesson) {
          const lessonDate = String(lesson.lesson.lessonDate).slice(0, 10);
          if (lessonDate !== date) {
            await db.createQrScanLog({
              studentId: student.studentId,
              scannedBy: ctx.user.id,
              sessionId: input.attendanceSessionId,
              branchId: lesson.lesson.branchId ?? undefined,
              roomId: lesson.lesson.roomId ?? undefined,
              scanType: "attendance",
              result: "rejected",
              failureReason: "WRONG_DATE",
              timestamp: now,
              deviceInfo: input.source,
            });
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "لا يمكن تسجيل حضور هذه الحصة خارج تاريخها",
            });
          }
          if (!["scheduled", "in_progress"].includes(lesson.lesson.status)) {
            await db.createQrScanLog({
              studentId: student.studentId,
              scannedBy: ctx.user.id,
              sessionId: input.attendanceSessionId,
              branchId: lesson.lesson.branchId ?? undefined,
              roomId: lesson.lesson.roomId ?? undefined,
              scanType: "attendance",
              result: "rejected",
              failureReason: "SESSION_CLOSED",
              timestamp: now,
              deviceInfo: input.source,
            });
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "الحصة غير مفتوحة لتسجيل الحضور",
            });
          }
          const currentMinutes = cairoClockMinutes(now);
          const startMinutes =
            Number(lesson.lesson.startTime.slice(0, 2)) * 60 +
            Number(lesson.lesson.startTime.slice(3, 5));
          const endMinutes =
            Number(lesson.lesson.endTime.slice(0, 2)) * 60 +
            Number(lesson.lesson.endTime.slice(3, 5));
          if (
            currentMinutes < startMinutes - 30 ||
            currentMinutes > endMinutes
          ) {
            await db.createQrScanLog({
              studentId: student.studentId,
              scannedBy: ctx.user.id,
              sessionId: input.attendanceSessionId,
              branchId: lesson.lesson.branchId ?? undefined,
              roomId: lesson.lesson.roomId ?? undefined,
              scanType: "attendance",
              result: "rejected",
              failureReason: "OUTSIDE_ATTENDANCE_TIME",
              timestamp: now,
              deviceInfo: input.source,
            });
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "الحضور متاح قبل بداية الحصة بنصف ساعة وحتى نهايتها",
            });
          }
        }
        if (
          lesson &&
          ((input.teacherId && input.teacherId !== lesson.lesson.teacherId) ||
            (input.courseId && input.courseId !== lesson.lesson.courseId))
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "اختيار المدرس أو المادة لا يطابق الحصة",
          });
        const lateMinutes = lesson
          ? Math.max(
              cairoClockMinutes(now) -
                (Number(lesson.lesson.startTime.split(":")[0]) * 60 +
                  Number(lesson.lesson.startTime.split(":")[1])) -
                attendanceGracePeriod,
              0
            )
          : 0;
        const attendanceStatus =
          lateMinutes > 0 ? ("late" as const) : ("present" as const);
        const attendanceKey =
          input.idempotencyKey ||
          `${student.studentId}:${date}:${resolvedLessonId ?? "general"}`;
        const existing = await db.getAttendanceByStudentAndDate(
          student.studentId,
          attendanceDate,
          resolvedLessonId
        );
        if (existing) {
          await db.createQrScanLog({
            studentId: student.studentId,
            scannedBy: ctx.user.id,
            sessionId: input.attendanceSessionId,
            branchId: lesson?.lesson.branchId ?? undefined,
            roomId: lesson?.lesson.roomId ?? undefined,
            scanType: "attendance",
            result: "duplicate",
            failureReason: "ALREADY_ATTENDED",
            timestamp: now,
            deviceInfo: input.source,
          });
          await db.createScanLog({
            studentId: student.studentId,
            studentName: student.fullName,
            attendanceStatus: "already_registered",
            scanTime: now,
            operator: ctx.user.name || "Unknown",
            scannerType: input.source,
          });
          await audit(
            ctx,
            "DUPLICATE_ATTENDANCE",
            "attendance",
            String(existing.id),
            { studentId: student.studentId, source: input.source, date }
          );
          return {
            status: "already_registered" as const,
            message: "تم تسجيل الحضور مسبقًا",
            student,
            attendance: existing,
            serverTimestamp: now,
            date,
            day,
          };
        }
        const attendanceData = {
          studentId: student.studentId,
          studentName: student.fullName,
          date: attendanceDate,
          day,
          checkInTime: now,
          time: now,
          status: attendanceStatus,
          lateMinutes,
          operator: ctx.user.name || "Unknown",
          device: input.source,
          attendanceKey,
          lessonId: resolvedLessonId,
          attendanceSessionId: input.attendanceSessionId,
          teacherId: lesson?.lesson.teacherId,
          courseId: lesson?.lesson.courseId,
          section: lesson?.lesson.section,
          groupName: lesson?.lesson.groupName,
          roomId: lesson?.lesson.roomId,
          scheduledStartTime: lesson?.lesson.startTime,
          scheduledEndTime: lesson?.lesson.endTime,
          subscriptionStatus: subscription.status,
          priceSnapshot: lesson?.lesson.priceSnapshot,
          createdAt: now,
          updatedAt: now,
        };
        try {
          const created = lesson
            ? await educationDb.createAttendanceForLesson(
                attendanceData,
                lesson.lesson.teacherId,
                monthForCairoDate(now)
              )
            : await db.createAttendance(attendanceData);
          await db.createQrScanLog({
            studentId: student.studentId,
            scannedBy: ctx.user.id,
            sessionId: input.attendanceSessionId,
            branchId: lesson?.lesson.branchId ?? undefined,
            roomId: lesson?.lesson.roomId ?? undefined,
            scanType: "attendance",
            result: "success",
            timestamp: now,
            deviceInfo: input.source,
          });
          await db.createScanLog({
            studentId: student.studentId,
            studentName: student.fullName,
            attendanceStatus: attendanceStatus,
            scanTime: now,
            operator: ctx.user.name || "Unknown",
            scannerType: input.source,
          });
          await audit(
            ctx,
            "CREATE_ATTENDANCE",
            "attendance",
            student.studentId,
            {
              source: input.source,
              date,
              day,
              lessonId: resolvedLessonId,
              attendanceStatus,
            }
          );
          return {
            status: "success" as const,
            attendanceStatus,
            message:
              attendanceStatus === "late"
                ? "تم تسجيل الحضور متأخرًا"
                : "تم تسجيل الحضور بنجاح",
            student,
            attendance: created,
            serverTimestamp: now,
            date,
            day,
            subscriptionStatus: subscription.status,
            subscriptionExpiresAt: subscription.expiresAt,
          };
        } catch (error) {
          if (!isDuplicateError(error)) throw error;
          const duplicate = await db.getAttendanceByStudentAndDate(
            student.studentId,
            attendanceDate,
            resolvedLessonId
          );
          await db.createScanLog({
            studentId: student.studentId,
            studentName: student.fullName,
            attendanceStatus: "already_registered",
            scanTime: now,
            operator: ctx.user.name || "Unknown",
            scannerType: input.source,
          });
          await audit(
            ctx,
            "DUPLICATE_ATTENDANCE",
            "attendance",
            student.studentId,
            {
              studentId: student.studentId,
              source: input.source,
              date,
              reason: "DATABASE_UNIQUE_CONSTRAINT",
            }
          );
          return {
            status: "already_registered" as const,
            message: "تم تسجيل الحضور مسبقًا",
            student,
            attendance: duplicate ?? null,
            serverTimestamp: now,
            date,
            day,
          };
        }
      }),
    markAbsent: withPermission("CREATE_ATTENDANCE")
      .input(
        z.object({
          studentId: z
            .string()
            .transform(normalizeStudentId)
            .pipe(z.string().min(1).max(50)),
          lessonId: z.number().int().positive(),
          scheduled: z.boolean().default(false),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!(await educationDb.isFeatureEnabled("ALLOW_MANUAL_ABSENCE", true)))
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "تسجيل الغياب اليدوي غير مفعل حاليًا",
          });
        const now = new Date();
        const { date, day } = cairoDateParts(now);
        const attendanceDate = new Date(`${date}T00:00:00.000Z`);
        const student = await db.getStudentByStudentId(input.studentId);
        const lesson = await educationDb.getLesson(input.lessonId);
        if (lesson)
          await assertEmployeeBranchAccess(ctx, lesson.lesson.branchId);
        if (
          !student ||
          !lesson ||
          lesson.lesson.status === "cancelled" ||
          !(await educationDb.isStudentLinkedToLesson(
            input.lessonId,
            input.studentId
          ))
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "الطالب أو الحصة غير صالحين",
          });
        if (input.scheduled) {
          const policy = (await educationDb.listAbsencePolicies()).find(
            item => item.policyKey === "SCHEDULED_LESSON_ABSENCE"
          );
          const lessonDate = String(lesson.lesson.lessonDate).slice(0, 10);
          const lessonEnd = new Date(
            `${lessonDate}T${lesson.lesson.endTime}:00+03:00`
          );
          if (
            !policy ||
            !shouldAutoMarkScheduledAbsence({ policy, lessonEnd, now })
          )
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "سياسة الغياب للحصة المجدولة لا تسمح بالتسجيل الآن",
            });
        }
        const existing = await db.getAttendanceByStudentAndDate(
          input.studentId,
          attendanceDate,
          input.lessonId
        );
        if (existing)
          return {
            status: "already_registered" as const,
            attendance: existing,
            date,
            day,
          };
        const attendanceKey = `${input.studentId}:${date}:${input.lessonId}`;
        const data = buildAbsentAttendanceData({
          studentId: input.studentId,
          studentName: student.fullName,
          date: attendanceDate,
          day,
          now,
          operator: ctx.user.name || "Unknown",
          attendanceKey,
          lessonId: input.lessonId,
          teacherId: lesson.lesson.teacherId,
          courseId: lesson.lesson.courseId,
          section: lesson.lesson.section,
          priceSnapshot: lesson.lesson.priceSnapshot,
        });
        const created = await educationDb.createAttendanceForLesson(
          data,
          lesson.lesson.teacherId,
          monthForCairoDate(now)
        );
        await audit(ctx, "MARK_ABSENT", "attendance", student.studentId, {
          lessonId: input.lessonId,
          date,
          reason: "MANUAL_ABSENCE",
        });
        return { status: "absent" as const, attendance: created, date, day };
      }),
    list: withPermission("VIEW_ATTENDANCE")
      .input(
        z.object({
          date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional(),
          studentId: z.string().trim().max(50).optional(),
          search: z.string().trim().max(120).optional(),
          grade: z.string().trim().max(100).optional(),
          status: z.enum(["present", "absent", "late", "excused"]).optional(),
          limit: z.number().int().min(1).max(100).default(50),
          offset: z.number().int().min(0).default(0),
        })
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance");
        return db.listAttendance(input);
      }),
    count: withPermission("VIEW_ATTENDANCE")
      .input(
        z.object({
          date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional(),
          studentId: z.string().trim().max(50).optional(),
          search: z.string().trim().max(120).optional(),
          grade: z.string().trim().max(100).optional(),
          status: z.enum(["present", "absent", "late", "excused"]).optional(),
        })
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance");
        return db.countAttendance(input);
      }),
    stats: withAnyPermission("VIEW_ATTENDANCE_REPORTS", "VIEW_LESSONS")
      .input(
        z
          .object({
            date: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
          })
          .default({})
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance_reports");
        const date = input.date || cairoDateParts(new Date()).date;
        const bounds = cairoDayBounds(date);
        return db.getAttendanceStats(date, bounds.start, bounds.end);
      }),
    breakdowns: withPermission("VIEW_ATTENDANCE_REPORTS")
      .input(
        z
          .object({
            date: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
          })
          .default({})
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance_reports");
        return db.getAttendanceBreakdowns(
          input.date || cairoDateParts(new Date()).date
        );
      }),
    update: withPermission("EDIT_ATTENDANCE")
      .input(
        z.object({
          id: z.number().int().positive(),
          status: z.enum(["present", "late", "absent", "excused"]),
          lateMinutes: z.number().int().min(0).max(1440).default(0),
          reason: z.string().trim().min(3).max(500),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance");
        const previous = await db.getAttendanceById(input.id);
        if (!previous)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "سجل الحضور غير موجود",
          });
        const updated = await db.updateAttendanceStatus(
          input.id,
          input.status,
          input.status === "late" ? input.lateMinutes : 0
        );
        await audit(ctx, "UPDATE_ATTENDANCE", "attendance", String(input.id), {
          reason: input.reason,
          old: previous,
          new: updated,
        });
        return updated;
      }),
    remove: withPermission("DELETE_ATTENDANCE")
      .input(
        z.object({
          id: z.number().int().positive(),
          reason: z.string().trim().min(3).max(500).default("ADMIN_DELETE"),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance");
        const previous = await db.getAttendanceById(input.id);
        await db.deleteAttendanceById(input.id);
        await audit(ctx, "DELETE_ATTENDANCE", "attendance", String(input.id), {
          reason: input.reason,
          old: previous,
          new: null,
        });
        return { success: true as const };
      }),
  }),
  offlineSync: router({
    enqueue: withPermission("SYNC_OFFLINE_ATTENDANCE")
      .input(
        z.object({
          idempotencyKey: z.string().trim().min(8).max(180),
          payload: z.record(z.string(), z.unknown()),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const item = await db.enqueueOfflineSync(input);
        await audit(
          ctx,
          "QUEUE_OFFLINE_ATTENDANCE",
          "offlineSyncQueue",
          input.idempotencyKey,
          { idempotencyKey: input.idempotencyKey }
        );
        return item;
      }),
    pending: withPermission("SYNC_OFFLINE_ATTENDANCE")
      .input(
        z
          .object({ limit: z.number().int().min(1).max(100).default(100) })
          .optional()
      )
      .query(({ input }) => db.listPendingOfflineSync(input?.limit ?? 100)),
    resolve: withPermission("SYNC_OFFLINE_ATTENDANCE")
      .input(
        z.object({
          idempotencyKey: z.string().trim().min(8).max(180),
          status: z.enum(["synced", "failed"]),
          lastError: z.string().trim().max(1000).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const item = await db.markOfflineSync(
          input.idempotencyKey,
          input.status,
          input.lastError
        );
        await audit(
          ctx,
          "RESOLVE_OFFLINE_ATTENDANCE",
          "offlineSyncQueue",
          input.idempotencyKey,
          { status: input.status, lastError: input.lastError ?? null }
        );
        return item;
      }),
  }),
  audit: router({
    list: withPermission("SECURITY_SETTINGS").query(async ({ ctx }) => {
      await requireFeature(ctx, "audit_logs");
      return db.listAuditLogs();
    }),
  }),
});

export const defaultPermissionsForRole = (
  role:
    | "scanner"
    | "attendance"
    | "reports"
    | "staff"
    | "manager"
    | "teacher"
    | "student"
    | "general_admin"
    | "admin"
    | "master_admin"
): Permission[] =>
  role === "scanner"
    ? [...DEFAULT_SCANNER_PERMISSIONS]
    : role === "attendance"
      ? [...DEFAULT_ATTENDANCE_PERMISSIONS]
      : role === "reports"
        ? [...DEFAULT_REPORTS_PERMISSIONS]
        : role === "teacher"
          ? [...DEFAULT_TEACHER_PERMISSIONS]
          : role === "student"
            ? [...DEFAULT_STUDENT_PERMISSIONS]
            : role === "general_admin"
              ? [...DEFAULT_GENERAL_ADMIN_PERMISSIONS]
              : role === "master_admin" || role === "admin"
                ? [...DEFAULT_MASTER_ADMIN_PERMISSIONS]
                : role === "manager"
                  ? [...DEFAULT_MANAGER_PERMISSIONS]
                  : [...DEFAULT_STAFF_PERMISSIONS];
export function normalizeEmployeePermissions(
  role:
    | "scanner"
    | "attendance"
    | "reports"
    | "staff"
    | "manager"
    | "teacher"
    | "student"
    | "general_admin"
    | "admin"
    | "master_admin",
  requested: Permission[]
) {
  return role === "scanner"
    ? [...DEFAULT_SCANNER_PERMISSIONS]
    : role === "attendance"
      ? [...DEFAULT_ATTENDANCE_PERMISSIONS]
      : role === "reports"
        ? [...DEFAULT_REPORTS_PERMISSIONS]
        : role === "teacher"
          ? [...DEFAULT_TEACHER_PERMISSIONS]
          : role === "student"
            ? [...DEFAULT_STUDENT_PERMISSIONS]
            : role === "general_admin"
              ? [...DEFAULT_GENERAL_ADMIN_PERMISSIONS]
              : role === "master_admin" || role === "admin"
                ? [...DEFAULT_MASTER_ADMIN_PERMISSIONS]
                : requested;
}
