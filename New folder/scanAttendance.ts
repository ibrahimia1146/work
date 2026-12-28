import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { router } from "./_core/trpc";
import * as db from "./db";
import * as educationDb from "./educationDb";
import {
  assertEmployeeBranchAccess,
  withAnyPermission,
  withPermission,
} from "./management";
import { requireFeature } from "./featureGate";

const cairoDate = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find(part => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}-${value("day")}`;
};

const scanInput = z.object({
  credential: z.string().trim().min(1).max(240),
  branchId: z.number().int().positive(),
  method: z.enum(["camera", "usb", "manual"]).default("manual"),
  deviceInfo: z.string().trim().max(500).optional(),
});

async function studentFromCredential(credential: string) {
  return db.resolveStudentByQrValue(credential);
}

async function assertStudentBranch(
  student: { branchId: number | null },
  branchId: number
) {
  if (student.branchId && student.branchId !== branchId)
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "الطالب غير تابع لهذا الفرع",
    });
}

export const scanAttendanceRouter = router({
  branches: router({
    list: withAnyPermission("VIEW_SCAN", "CENTER_ENTRY", "CENTER_EXIT").query(
      async ({ ctx }) => {
        await requireFeature(ctx, "attendance_register");
        const rows = await db.listBranches();
        if (ctx.user.role === "admin" || ctx.user.role === "platform_owner")
          return rows;
        return Promise.all(
          rows
            .filter(row => row.status === "active")
            .map(async row => {
              try {
                await assertEmployeeBranchAccess(ctx, row.id);
                return row;
              } catch {
                return null;
              }
            })
        ).then(rows =>
          rows.filter((row): row is NonNullable<typeof row> => Boolean(row))
        );
      }
    ),
  }),
  lessons: router({
    list: withAnyPermission(
      "VIEW_SCAN",
      "VIEW_ATTENDANCE_SESSIONS",
      "START_ATTENDANCE"
    )
      .input(
        z
          .object({
            date: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
            branchId: z.number().int().positive().optional(),
          })
          .optional()
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance_register");
        const rows = await educationDb.listLessons(input?.date || cairoDate());
        const filtered = rows.filter(
          row => !input?.branchId || row.lesson.branchId === input.branchId
        );
        if (ctx.user.role === "admin" || ctx.user.role === "platform_owner")
          return filtered;
        return Promise.all(
          filtered.map(async row => {
            if (row.lesson.branchId)
              await assertEmployeeBranchAccess(ctx, row.lesson.branchId);
            return row;
          })
        );
      }),
  }),
  sessions: router({
    list: withPermission("VIEW_ATTENDANCE_SESSIONS")
      .input(
        z
          .object({
            date: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
          })
          .optional()
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance_register");
        const rows = await db.listAttendanceSessions(
          input?.date || cairoDate()
        );
        return Promise.all(
          rows
            .filter(
              row =>
                !row.lesson.branchId ||
                ctx.user.role === "admin" ||
                ctx.user.role === "platform_owner"
            )
            .map(async row => {
              if (row.lesson.branchId)
                await assertEmployeeBranchAccess(ctx, row.lesson.branchId);
              return row;
            })
        );
      }),
    roster: withPermission("VIEW_ATTENDANCE_SESSIONS")
      .input(z.object({ id: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance_register");
        const session = await db.getAttendanceSession(input.id);
        if (!session)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "جلسة الحضور غير موجودة",
          });
        await assertEmployeeBranchAccess(ctx, session.lesson.branchId);
        return educationDb.listLessonRoster(session.lesson.id);
      }),
    get: withPermission("VIEW_ATTENDANCE_SESSIONS")
      .input(z.object({ id: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance_register");
        const row = await db.getAttendanceSession(input.id);
        if (!row)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "جلسة الحضور غير موجودة",
          });
        await assertEmployeeBranchAccess(ctx, row.lesson.branchId);
        return row;
      }),
    start: withPermission("START_ATTENDANCE")
      .input(
        z.object({
          lessonId: z.number().int().positive(),
          gracePeriod: z.number().int().min(0).max(120).optional(),
          location: z.string().trim().max(255).optional(),
          deviceInfo: z.string().trim().max(500).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance_register");
        const row = await educationDb.getLesson(input.lessonId);
        if (!row)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الحصة غير موجودة",
          });
        await assertEmployeeBranchAccess(ctx, row.lesson.branchId);
        if (String(row.lesson.lessonDate).slice(0, 10) !== cairoDate())
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "لا يمكن فتح الحضور خارج تاريخ الحصة",
          });
        if (!["scheduled", "in_progress"].includes(row.lesson.status))
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "الحصة غير متاحة لفتح الحضور",
          });
        const now = new Date();
        const session = await db.createAttendanceSession({
          lessonId: input.lessonId,
          startedBy: ctx.user.id,
          startedAt: now,
          status: "open",
          gracePeriod: input.gracePeriod ?? row.lesson.gracePeriod,
          location: input.location,
          deviceInfo: input.deviceInfo,
          createdAt: now,
        });
        await educationDb.updateLesson(input.lessonId, {
          status: "in_progress",
        });
        await db.createQrScanLog({
          scannedBy: ctx.user.id,
          sessionId: session?.id,
          branchId: row.lesson.branchId ?? undefined,
          roomId: row.lesson.roomId ?? undefined,
          scanType: "attendance",
          result: "success",
          timestamp: now,
          deviceInfo: input.deviceInfo,
        });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Unknown",
          action: "START_ATTENDANCE",
          entityType: "attendance_session",
          entityId: String(session?.id),
          details: JSON.stringify({
            lessonId: input.lessonId,
            branchId: row.lesson.branchId,
            location: input.location ?? null,
          }),
        });
        return db.getAttendanceSession(session!.id);
      }),
    end: withPermission("END_ATTENDANCE")
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance_register");
        const current = await db.getAttendanceSession(input.id);
        if (!current)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "جلسة الحضور غير موجودة",
          });
        await assertEmployeeBranchAccess(ctx, current.lesson.branchId);
        const closed = await db.closeAttendanceSession(input.id);
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Unknown",
          action: "END_ATTENDANCE",
          entityType: "attendance_session",
          entityId: String(input.id),
          details: JSON.stringify({
            lessonId: current.lesson.id,
            finalStatistics: closed?.session
              ? {
                  total: closed.session.finalTotal,
                  present: closed.session.finalPresent,
                  late: closed.session.finalLate,
                  absent: closed.session.finalAbsent,
                  excused: closed.session.finalExcused,
                }
              : null,
          }),
        });
        return closed;
      }),
  }),
  center: router({
    checkIn: withPermission("CENTER_ENTRY")
      .input(scanInput)
      .mutation(async ({ ctx, input }) => {
        const student = await studentFromCredential(input.credential);
        const now = new Date();
        const date = new Date(`${cairoDate(now)}T00:00:00.000Z`);
        if (!student || student.registrationStatus !== "active") {
          await db.createQrScanLog({
            scannedBy: ctx.user.id,
            branchId: input.branchId,
            scanType: "center_check_in",
            result: "rejected",
            failureReason: "STUDENT_NOT_FOUND",
            timestamp: now,
            deviceInfo: input.deviceInfo,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الطالب غير مسجل أو غير نشط",
          });
        }
        await assertEmployeeBranchAccess(ctx, input.branchId);
        await assertStudentBranch(student, input.branchId);
        const existing = await db.getCenterEntry(
          student.studentId,
          input.branchId,
          date
        );
        if (existing) {
          await db.createQrScanLog({
            studentId: student.studentId,
            scannedBy: ctx.user.id,
            branchId: input.branchId,
            scanType: "center_check_in",
            result: "duplicate",
            failureReason: "ALREADY_CHECKED_IN",
            timestamp: now,
            deviceInfo: input.deviceInfo,
          });
          return {
            status: "already_registered" as const,
            message: "تم تسجيل دخول الطالب اليوم مسبقًا",
            student,
            entry: existing,
          };
        }
        const entry = await db.createCenterEntry({
          studentId: student.studentId,
          branchId: input.branchId,
          checkInTime: now,
          scannedBy: ctx.user.id,
          method: input.method,
          date,
          deviceInfo: input.deviceInfo,
          createdAt: now,
        });
        await db.createQrScanLog({
          studentId: student.studentId,
          scannedBy: ctx.user.id,
          branchId: input.branchId,
          scanType: "center_check_in",
          result: "success",
          timestamp: now,
          deviceInfo: input.deviceInfo,
        });
        if (
          await educationDb.isFeatureEnabled("ATTENDANCE_NOTIFICATIONS", false)
        )
          await db.createAttendanceNotification({
            type: "attendance",
            studentId: student.studentId,
            message: `تم دخول الطالب ${student.fullName} إلى المركز`,
            status: "pending",
            createdAt: now,
          });
        return {
          status: "success" as const,
          message: "تم تسجيل دخول الطالب بنجاح",
          student,
          entry,
        };
      }),
    checkOut: withPermission("CENTER_EXIT")
      .input(scanInput)
      .mutation(async ({ ctx, input }) => {
        const student = await studentFromCredential(input.credential);
        const now = new Date();
        const date = new Date(`${cairoDate(now)}T00:00:00.000Z`);
        await assertEmployeeBranchAccess(ctx, input.branchId);
        if (!student || student.registrationStatus !== "active") {
          await db.createQrScanLog({
            scannedBy: ctx.user.id,
            branchId: input.branchId,
            scanType: "center_check_out",
            result: "rejected",
            failureReason: "STUDENT_NOT_FOUND",
            timestamp: now,
            deviceInfo: input.deviceInfo,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الطالب غير مسجل أو غير نشط",
          });
        }
        await assertStudentBranch(student, input.branchId);
        const existing = await db.getCenterEntry(
          student.studentId,
          input.branchId,
          date
        );
        if (!existing)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "لا يوجد دخول مسجل لهذا الطالب اليوم",
          });
        if (existing.checkOutTime) {
          await db.createQrScanLog({
            studentId: student.studentId,
            scannedBy: ctx.user.id,
            branchId: input.branchId,
            scanType: "center_check_out",
            result: "duplicate",
            failureReason: "ALREADY_CHECKED_OUT",
            timestamp: now,
            deviceInfo: input.deviceInfo,
          });
          return {
            status: "already_registered" as const,
            message: "تم تسجيل خروج الطالب مسبقًا",
            student,
            entry: existing,
          };
        }
        const entry = await db.checkoutCenterEntry(existing.id, now);
        await db.createQrScanLog({
          studentId: student.studentId,
          scannedBy: ctx.user.id,
          branchId: input.branchId,
          scanType: "center_check_out",
          result: "success",
          timestamp: now,
          deviceInfo: input.deviceInfo,
        });
        return {
          status: "success" as const,
          message: "تم تسجيل خروج الطالب بنجاح",
          student,
          entry,
        };
      }),
    list: withPermission("VIEW_CENTER_ENTRIES")
      .input(
        z
          .object({
            date: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
            branchId: z.number().int().positive().optional(),
          })
          .optional()
      )
      .query(async ({ ctx, input }) => {
        if (input?.branchId)
          await assertEmployeeBranchAccess(ctx, input.branchId);
        const rows = await db.listCenterEntries(
          input?.date || cairoDate(),
          input?.branchId
        );
        if (ctx.user.role === "admin" || ctx.user.role === "platform_owner")
          return rows;
        return Promise.all(
          rows
            .filter(row => row.entry.branchId)
            .map(async row => {
              await assertEmployeeBranchAccess(ctx, row.entry.branchId);
              return row;
            })
        );
      }),
  }),
  qr: router({
    issue: withPermission("MANAGE_STUDENT_QR")
      .input(z.object({ studentId: z.string().trim().min(1).max(50) }))
      .mutation(async ({ ctx, input }) => {
        const student = await db.getStudentByStudentId(input.studentId);
        if (!student)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الطالب غير موجود",
          });
        const issued = await db.issueStudentQrToken(student.studentId);
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Unknown",
          action: "QR_REGENERATE",
          entityType: "student_qr",
          entityId: student.studentId,
          details: JSON.stringify({
            qrId: issued.record?.id,
            tokenLast4: issued.record?.tokenLast4,
          }),
        });
        return { student, token: issued.token, record: issued.record };
      }),
    view: withPermission("VIEW_STUDENT_DETAILS")
      .input(z.object({ studentId: z.string().trim().min(1).max(50) }))
      .query(async ({ input }) => {
        const student = await db.getStudentByStudentId(input.studentId);
        if (!student)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الطالب غير موجود",
          });
        return { student, qr: await db.getStudentQrToken(student.studentId) };
      }),
    setStatus: withPermission("MANAGE_STUDENT_QR")
      .input(
        z.object({
          id: z.number().int().positive(),
          status: z.enum(["active", "inactive", "revoked"]),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const record = await db.updateStudentQrStatus(input.id, input.status);
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Unknown",
          action: `QR_${input.status.toUpperCase()}`,
          entityType: "student_qr",
          entityId: String(input.id),
          details: JSON.stringify({ status: input.status }),
        });
        return record;
      }),
  }),
  logs: router({
    list: withPermission("VIEW_SCAN_LOGS")
      .input(
        z
          .object({ limit: z.number().int().min(1).max(200).default(100) })
          .optional()
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "scan_logs");
        const rows = await db.listQrScanLogs(input?.limit ?? 100);
        if (ctx.user.role === "admin" || ctx.user.role === "platform_owner")
          return rows;
        const visible = await Promise.all(
          rows
            .filter(row => Boolean(row.log.branchId))
            .map(async row => {
              try {
                await assertEmployeeBranchAccess(ctx, row.log.branchId!);
                return row;
              } catch {
                return null;
              }
            })
        );
        return visible.filter((row): row is NonNullable<typeof row> =>
          Boolean(row)
        );
      }),
  }),
  notifications: router({
    list: withAnyPermission(
      "MANAGE_ATTENDANCE_NOTIFICATIONS",
      "VIEW_ATTENDANCE_REPORTS"
    )
      .input(
        z
          .object({ limit: z.number().int().min(1).max(100).default(50) })
          .optional()
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "attendance_reports");
        return db.listAttendanceNotifications(input?.limit ?? 50);
      }),
  }),
});
