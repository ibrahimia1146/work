import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { sdk } from "./_core/sdk";
import * as db from "./db";
import { hashPassword, verifyPassword } from "./management";
import { managementRouter } from "./management";
import { getFeatureEntitlementsForUser } from "./featureGate";
import { educationRouter } from "./education";
import { platformRouter } from "./platform";
import { scanAttendanceRouter } from "./scanAttendance";
import {
  EMPLOYEE_PASSWORD_ERROR,
  isValidEmployeePassword,
} from "../shared/validation";

export function getEmployeeLandingPath(role: string) {
  if (role === "scanner") return "/scanner";
  if (role === "attendance") return "/scan";
  if (role === "reports") return "/attendance/reports";
  if (role === "teacher") return "/teacher";
  if (role === "student") return "/student";
  if (role === "platform_owner") return "/platform";
  if (role === "super_admin") return "/admin";
  if (
    role === "admin" ||
    role === "master_admin" ||
    role === "general_admin" ||
    role === "manager"
  )
    return "/dashboard";
  return "/employee";
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    permissions: protectedProcedure.query(async ({ ctx }) => {
      const isPlatformOwner = ctx.user.role === "platform_owner";
      const employee =
        isPlatformOwner || ctx.user.role === "admin"
          ? null
          : await db.getEmployeeByUserId(ctx.user.id);
      const role = isPlatformOwner
        ? "platform_owner"
        : ctx.user.role === "admin"
          ? "admin"
          : employee?.role || "staff";
      const mustChangePassword = Boolean(employee?.mustChangePassword);
      let permissions: string[] = [];
      if (isPlatformOwner || ctx.user.role === "admin") permissions = ["*"];
      else if (employee?.status === "active" && !mustChangePassword) {
        try {
          permissions = JSON.parse(employee.permissions) as string[];
        } catch {
          permissions = [];
        }
      }
      const features = mustChangePassword
        ? []
        : await getFeatureEntitlementsForUser(ctx.user.id);
      return {
        role,
        permissions,
        mustChangePassword,
        organizationIds: await db.listOrganizationIdsForUser(ctx.user.id),
        featureKeys: features.map(feature => feature.featureKey),
        features,
      };
    }),
    loginEmployee: publicProcedure
      .input(
        z.object({
          username: z.string().trim().min(3).max(120),
          password: z.string().min(1).max(200),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const genericError = () =>
          new TRPCError({
            code: "UNAUTHORIZED",
            message: "بيانات الدخول غير صحيحة أو الحساب غير متاح",
          });
        const employee = await db.getEmployeeByUsername(input.username);
        const now = new Date();

        // Local platform/admin accounts may live directly in users rather than employees.
        // They use the same signed local session cookie and never touch OAuth.
        if (!employee) {
          const localUser = await db.getUserByUsername(input.username);
          if (
            !localUser ||
            localUser.accountStatus !== "active" ||
            !localUser.passwordHash ||
            !verifyPassword(input.password, localUser.passwordHash)
          ) {
            throw genericError();
          }
          const token = await sdk.createSessionToken(localUser.openId, {
            name: localUser.name || localUser.username || input.username,
            expiresInMs: 8 * 60 * 60 * 1000,
            sessionVersion: localUser.sessionVersion || 0,
          });
          ctx.res.cookie(COOKIE_NAME, token, {
            ...getSessionCookieOptions(ctx.req),
            maxAge: 8 * 60 * 60 * 1000,
          });
          return {
            success: true,
            mustChangePassword: false,
            redirectPath: getEmployeeLandingPath(localUser.role),
            user: {
              id: localUser.id,
              name: localUser.name,
              role: localUser.role,
              permissions: ["*"],
              organizationIds: await db.listOrganizationIdsForUser(
                localUser.id
              ),
              featureKeys: (
                await getFeatureEntitlementsForUser(localUser.id)
              ).map(feature => feature.featureKey),
            },
          };
        }
        if (
          employee.status === "disabled" ||
          employee.status === "inactive" ||
          employee.status === "suspended"
        )
          throw genericError();
        if (employee.lockedUntil && employee.lockedUntil > now)
          throw genericError();
        if (employee.status === "locked") throw genericError();
        const user =
          (await db.getUserByOpenId(`employee:${employee.username}`)) ??
          (await db.getUserByOpenId(`local:${employee.username}`));
        if (
          !user ||
          user.accountStatus !== "active" ||
          !verifyPassword(input.password, employee.passwordHash)
        ) {
          const failedAttempts = (employee.failedLoginAttempts || 0) + 1;
          const shouldLock = failedAttempts >= 5;
          await db.updateEmployeeLoginState(employee.id, {
            failedLoginAttempts: shouldLock ? 0 : failedAttempts,
            status: shouldLock ? "locked" : "active",
            lockedUntil: shouldLock
              ? new Date(now.getTime() + 15 * 60 * 1000)
              : null,
          });
          await db.createAuditLog({
            actorUserId: user?.id ?? null,
            actorName: input.username,
            action: shouldLock
              ? "EMPLOYEE_ACCOUNT_LOCKED"
              : "EMPLOYEE_LOGIN_FAILED",
            entityType: "employee",
            entityId: String(employee.id),
            details: JSON.stringify({
              reason: "INVALID_CREDENTIALS",
              failedAttempts: shouldLock ? 5 : failedAttempts,
            }),
          });
          await db.createLoginHistory({
            employeeId: employee.id,
            status: "failed",
            ipAddress: ctx.req.socket?.remoteAddress,
            userAgent: String(ctx.req.headers["user-agent"] || ""),
            reason: shouldLock ? "ACCOUNT_LOCKED" : "INVALID_CREDENTIALS",
          });
          throw genericError();
        }
        const nextVersion = employee.sessionVersion || 0;
        await db.updateEmployeeLoginState(employee.id, {
          failedLoginAttempts: 0,
          lockedUntil: null,
          status: "active",
          lastLoginAt: now,
        });
        await db.upsertUser({
          openId: user.openId,
          lastSignedIn: now,
          accountStatus: "active",
        });
        const token = await sdk.createSessionToken(user.openId, {
          name: user.name || employee.username,
          expiresInMs: 8 * 60 * 60 * 1000,
          employeeId: employee.id,
          sessionVersion: nextVersion,
        });
        ctx.res.cookie(COOKIE_NAME, token, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: 8 * 60 * 60 * 1000,
        });
        const expiresAt = new Date(now.getTime() + 8 * 60 * 60 * 1000);
        await db.createActiveEmployeeSession({
          employeeId: employee.id,
          sessionTokenHash: createHash("sha256").update(token).digest("hex"),
          ipAddress: ctx.req.socket?.remoteAddress,
          userAgent: String(ctx.req.headers["user-agent"] || ""),
          createdAt: now,
          lastSeenAt: now,
          expiresAt,
        });
        await db.createLoginHistory({
          employeeId: employee.id,
          status: "success",
          ipAddress: ctx.req.socket?.remoteAddress,
          userAgent: String(ctx.req.headers["user-agent"] || ""),
        });
        await db.createAuditLog({
          actorUserId: user.id,
          actorName: user.name || employee.username,
          action: "EMPLOYEE_LOGIN_SUCCESS",
          entityType: "employee",
          entityId: String(employee.id),
          details: JSON.stringify({
            mustChangePassword: employee.mustChangePassword,
          }),
        });
        let permissions: string[] = [];
        try {
          permissions = JSON.parse(employee.permissions);
        } catch {
          permissions = [];
        }
        const features = employee.mustChangePassword
          ? []
          : await getFeatureEntitlementsForUser(user.id);
        return {
          success: true,
          mustChangePassword: employee.mustChangePassword,
          redirectPath: employee.mustChangePassword
            ? "/change-password"
            : getEmployeeLandingPath(employee.role),
          user: {
            id: user.id,
            name: user.name,
            role: employee.role,
            permissions,
            organizationIds: await db.listOrganizationIdsForUser(user.id),
            featureKeys: features.map(feature => feature.featureKey),
          },
        };
      }),
    changePlatformOwnerPassword: protectedProcedure
      .input(
        z.object({
          currentPassword: z.string().min(1).max(200),
          newPassword: z
            .string()
            .refine(isValidEmployeePassword, EMPLOYEE_PASSWORD_ERROR),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.role !== "platform_owner") {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "هذه العملية متاحة لمالك المنصة فقط",
          });
        }
        if (
          !ctx.user.passwordHash ||
          !verifyPassword(input.currentPassword, ctx.user.passwordHash)
        ) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "كلمة المرور الحالية غير صحيحة",
          });
        }
        if (input.currentPassword === input.newPassword) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "يجب اختيار كلمة مرور جديدة مختلفة عن الحالية",
          });
        }
        const nextVersion = (ctx.user.sessionVersion || 0) + 1;
        await db.setUserCredentials(ctx.user.id, {
          passwordHash: hashPassword(input.newPassword),
          sessionVersion: nextVersion,
        });
        const token = await sdk.createSessionToken(ctx.user.openId, {
          name: ctx.user.name || ctx.user.username || "Platform Owner",
          expiresInMs: 8 * 60 * 60 * 1000,
          sessionVersion: nextVersion,
        });
        ctx.res.cookie(COOKIE_NAME, token, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: 8 * 60 * 60 * 1000,
        });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || ctx.user.username || "Platform Owner",
          action: "PLATFORM_OWNER_PASSWORD_CHANGED",
          entityType: "user",
          entityId: String(ctx.user.id),
          details: JSON.stringify({ method: "local_password" }),
        });
        return { success: true } as const;
      }),
    changeEmployeePassword: protectedProcedure
      .input(
        z.object({
          currentPassword: z.string().min(1).max(200),
          newPassword: z
            .string()
            .refine(isValidEmployeePassword, EMPLOYEE_PASSWORD_ERROR),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const employee = await db.getEmployeeByUserId(ctx.user.id);
        if (
          !employee ||
          !verifyPassword(input.currentPassword, employee.passwordHash)
        )
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "كلمة المرور الحالية غير صحيحة",
          });
        const nextVersion = (employee.sessionVersion || 0) + 1;
        await db.updateEmployeeLoginState(employee.id, {
          passwordChangedAt: new Date(),
          mustChangePassword: false,
          failedLoginAttempts: 0,
          lockedUntil: null,
          status: "active",
          sessionVersion: nextVersion,
        });
        await db.updateEmployee(employee.id, {
          passwordHash: hashPassword(input.newPassword),
        });
        const token = await sdk.createSessionToken(ctx.user.openId, {
          name: ctx.user.name || employee.username,
          expiresInMs: 8 * 60 * 60 * 1000,
          employeeId: employee.id,
          sessionVersion: nextVersion,
        });
        ctx.res.cookie(COOKIE_NAME, token, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: 8 * 60 * 60 * 1000,
        });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || employee.username,
          action: "EMPLOYEE_PASSWORD_CHANGED",
          entityType: "employee",
          entityId: String(employee.id),
          details: JSON.stringify({ forced: employee.mustChangePassword }),
        });
        return {
          success: true,
          redirectPath: getEmployeeLandingPath(employee.role),
        } as const;
      }),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      if (ctx.user?.loginMethod === "employee") {
        const employee = await db.getEmployeeByUserId(ctx.user.id);
        if (employee) {
          await db.createLoginHistory({
            employeeId: employee.id,
            status: "logout",
            ipAddress: ctx.req.socket?.remoteAddress,
            userAgent: String(ctx.req.headers["user-agent"] || ""),
          });
          await db.revokeEmployeeSessions(employee.id);
        }
      }
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  management: managementRouter,
  education: educationRouter,
  platform: platformRouter,
  scanAttendance: scanAttendanceRouter,
});

export type AppRouter = typeof appRouter;
