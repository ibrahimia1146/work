import { createHash, timingSafeEqual } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "./_core/trpc";
import { withPermission } from "./management";
import * as db from "./db";
import * as educationDb from "./educationDb";
import { listHeartbeatJobs } from "./_core/heartbeat";
import { parse as parseCookie } from "cookie";
import { COOKIE_NAME } from "@shared/const";
import { getFeatureEntitlementsForUser } from "./featureGate";

const offerTierSchema = z
  .object({
    minTeachers: z.number().int().positive(),
    maxTeachers: z.number().int().positive().nullable().optional(),
    discountType: z.enum(["percentage", "fixed"]),
    priceMode: z.enum(["discount", "final_price"]).default("discount"),
    value: z.string().regex(/^\d+(\.\d{1,2})?$/),
  })
  .refine(
    tier => tier.maxTeachers == null || tier.maxTeachers >= tier.minTeachers,
    "الحد الأقصى يجب أن يكون أكبر من أو يساوي الحد الأدنى"
  );
const offerRuleSchema = z
  .object({
    branchId: z.number().int().positive().nullable().optional(),
    educationalStage: z.string().trim().max(50).nullable().optional(),
    grade: z.string().trim().max(100).nullable().optional(),
    educationSystem: z.string().trim().max(100).nullable().optional(),
    academicTrack: z.string().trim().max(100).nullable().optional(),
    section: z.string().trim().max(100).nullable().optional(),
    courseId: z.number().int().positive().nullable().optional(),
    groupName: z.string().trim().max(100).nullable().optional(),
    minTeachers: z.number().int().positive().nullable().optional(),
    maxTeachers: z.number().int().positive().nullable().optional(),
    oneTimePerStudent: z.boolean().default(true),
    stackable: z.boolean().default(false),
  })
  .refine(
    rule =>
      rule.maxTeachers == null ||
      rule.minTeachers == null ||
      rule.maxTeachers >= rule.minTeachers,
    "حد المدرسين غير صحيح"
  );

const featureId = z.number().int().positive();
const sensitiveFeatureKeys = new Set([
  "platform_billing",
  "platform_structure",
  "platform_owner",
  "subscriptions",
  "employees",
  "audit_logs",
  "attendance_register",
  "student_registration",
]);

export function verifyPlatformOwnerConfirmationPassword(password: string) {
  const configuredPassword = process.env.PLATFORM_OWNER_CONFIRMATION_PASSWORD;
  if (!configuredPassword || !password || password.length > 256) return false;
  const expected = createHash("sha256").update(configuredPassword).digest();
  const actual = createHash("sha256").update(password).digest();
  return timingSafeEqual(actual, expected);
}

const visibility = z.enum([
  "platform_owner",
  "super_admin",
  "general_admin",
  "selected_employees",
  "selected_organizations",
  "everyone_permissions",
]);

function ensurePlatformOwner(role: string) {
  if (role !== "platform_owner")
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "هذه العملية متاحة لمالك المنصة فقط",
    });
}

async function platformAudit(
  ctx: any,
  action: string,
  entityType: string,
  entityId: string | undefined,
  before: unknown,
  after: unknown
) {
  await db.createPlatformAuditLog({
    actorUserId: ctx.user.id,
    actorName: ctx.user.name || "Platform Owner",
    action,
    entityType,
    entityId,
    beforeSnapshot: before == null ? null : JSON.stringify(before),
    afterSnapshot: after == null ? null : JSON.stringify(after),
  });
}

export const platformRouter = router({
  entitlements: protectedProcedure.query(async ({ ctx }) => {
    const catalog = await db.listPlatformFeatures();
    return {
      features:
        ctx.user.role === "platform_owner"
          ? catalog
          : await getFeatureEntitlementsForUser(ctx.user.id),
      configured: catalog.length > 0,
      isPlatformOwner: ctx.user.role === "platform_owner",
    };
  }),
  audit: router({
    list: withPermission("PLATFORM_AUDIT_VIEW")
      .input(
        z
          .object({ limit: z.number().int().positive().max(200).default(100) })
          .optional()
      )
      .query(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        return db.listPlatformAuditLogs(input?.limit ?? 100);
      }),
  }),
  system: router({
    health: withPermission("PLATFORM_INFRASTRUCTURE_VIEW").query(
      async ({ ctx }) => {
        ensurePlatformOwner(ctx.user.role);
        return db.getSystemHealth();
      }
    ),
    jobs: withPermission("PLATFORM_INFRASTRUCTURE_VIEW")
      .input(
        z
          .object({
            page: z.number().int().positive().optional(),
            pageSize: z.number().int().positive().max(100).optional(),
          })
          .optional()
      )
      .query(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const cookieHeader = ctx.req.headers.cookie || "";
        const session = parseCookie(cookieHeader)[COOKIE_NAME] || "";
        return listHeartbeatJobs(session, input);
      }),
  }),
  devices: router({
    list: withPermission("PLATFORM_INFRASTRUCTURE_VIEW")
      .input(
        z
          .object({ branchId: z.number().int().positive().optional() })
          .default({})
      )
      .query(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        return db.listAttendanceDevices(input.branchId);
      }),
    create: withPermission("PLATFORM_SETTINGS_MANAGE")
      .input(
        z.object({
          branchId: z.number().int().positive().optional(),
          name: z.string().trim().min(2).max(180),
          deviceKey: z
            .string()
            .trim()
            .min(8)
            .max(180)
            .regex(/^[A-Za-z0-9_.:-]+$/),
          deviceType: z
            .enum(["camera", "usb", "tablet", "other"])
            .default("camera"),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const device = await db.createAttendanceDevice({
          ...input,
          status: "active",
        });
        await platformAudit(
          ctx,
          "CREATE_ATTENDANCE_DEVICE",
          "attendance_device",
          String(device?.id),
          null,
          input
        );
        return device;
      }),
    update: withPermission("PLATFORM_SETTINGS_MANAGE")
      .input(
        z.object({
          id: z.number().int().positive(),
          name: z.string().trim().min(2).max(180).optional(),
          status: z.enum(["active", "disabled", "maintenance"]).optional(),
          lastSeenAt: z.date().nullable().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const { id, ...changes } = input;
        const device = await db.updateAttendanceDevice(id, changes);
        await platformAudit(
          ctx,
          "UPDATE_ATTENDANCE_DEVICE",
          "attendance_device",
          String(id),
          null,
          changes
        );
        return device;
      }),
  }),
  organizations: router({
    list: withPermission("PLATFORM_SETTINGS_MANAGE").query(async ({ ctx }) => {
      ensurePlatformOwner(ctx.user.role);
      return db.listOrganizations();
    }),
    create: withPermission("PLATFORM_SETTINGS_MANAGE")
      .input(
        z.object({
          name: z.string().trim().min(2).max(180),
          code: z
            .string()
            .trim()
            .min(2)
            .max(80)
            .regex(/^[A-Za-z0-9_-]+$/),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const organization = await db.createOrganization({
          ...input,
          status: "active",
        });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "CREATE_ORGANIZATION",
          entityType: "organization",
          entityId: String(organization?.id),
          details: JSON.stringify(input),
        });
        return organization;
      }),
  }),
  rooms: router({
    list: withPermission("PLATFORM_SETTINGS_MANAGE")
      .input(
        z
          .object({ branchId: z.number().int().positive().optional() })
          .default({})
      )
      .query(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        return db.listRooms(input.branchId);
      }),
    create: withPermission("PLATFORM_SETTINGS_MANAGE")
      .input(
        z.object({
          branchId: z.number().int().positive(),
          name: z.string().trim().min(2).max(180),
          roomNumber: z.string().trim().max(80).optional(),
          capacity: z.number().int().positive().max(10000),
          description: z.string().trim().max(1000).optional(),
          equipment: z.string().trim().max(2000).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const room = await db.createRoom({ ...input, status: "available" });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "CREATE_ROOM",
          entityType: "room",
          entityId: String(room?.id),
          details: JSON.stringify(input),
        });
        return room;
      }),
    update: withPermission("PLATFORM_SETTINGS_MANAGE")
      .input(
        z.object({
          id: z.number().int().positive(),
          name: z.string().trim().min(2).max(180).optional(),
          roomNumber: z.string().trim().max(80).nullable().optional(),
          capacity: z.number().int().positive().max(10000).optional(),
          description: z.string().trim().max(1000).nullable().optional(),
          equipment: z.string().trim().max(2000).nullable().optional(),
          status: z.enum(["available", "inactive"]).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const { id, ...changes } = input;
        const room = await db.updateRoom(id, changes);
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "UPDATE_ROOM",
          entityType: "room",
          entityId: String(id),
          details: JSON.stringify(changes),
        });
        return room;
      }),
  }),
  branches: router({
    list: withPermission("PLATFORM_SETTINGS_MANAGE")
      .input(
        z
          .object({ organizationId: z.number().int().positive().optional() })
          .default({})
      )
      .query(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        return db.listBranches(input.organizationId);
      }),
    create: withPermission("PLATFORM_SETTINGS_MANAGE")
      .input(
        z.object({
          organizationId: z.number().int().positive(),
          name: z.string().trim().min(2).max(180),
          code: z
            .string()
            .trim()
            .min(1)
            .max(80)
            .regex(/^[A-Za-z0-9_-]+$/),
          address: z.string().trim().max(1000).optional(),
          phone: z.string().trim().max(30).optional(),
          email: z.string().trim().email().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const branch = await db.createBranch({ ...input, status: "active" });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "CREATE_BRANCH",
          entityType: "branch",
          entityId: String(branch?.id),
          details: JSON.stringify(input),
        });
        return branch;
      }),
    update: withPermission("PLATFORM_SETTINGS_MANAGE")
      .input(
        z.object({
          id: z.number().int().positive(),
          name: z.string().trim().min(2).max(180).optional(),
          address: z.string().trim().max(1000).nullable().optional(),
          phone: z.string().trim().max(30).nullable().optional(),
          email: z.string().trim().email().nullable().optional(),
          status: z.enum(["active", "inactive"]).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const { id, ...changes } = input;
        const branch = await db.updateBranch(id, changes);
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "UPDATE_BRANCH",
          entityType: "branch",
          entityId: String(id),
          details: JSON.stringify(changes),
        });
        return branch;
      }),
  }),
  billing: router({
    catalog: router({
      courses: withPermission("PLATFORM_SERVICES_MANAGE").query(
        async ({ ctx }) => {
          ensurePlatformOwner(ctx.user.role);
          return educationDb.listCourses();
        }
      ),
      academicOptions: withPermission("PLATFORM_SERVICES_MANAGE")
        .input(
          z
            .object({
              category: z
                .enum(["stage", "system", "grade", "track", "section"])
                .optional(),
              parentKey: z.string().trim().max(120).optional(),
            })
            .optional()
        )
        .query(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          return educationDb.listAcademicOptions(
            input?.category,
            input?.parentKey
          );
        }),
    }),
    summary: withPermission("PLATFORM_SERVICES_MANAGE").query(
      async ({ ctx }) => {
        ensurePlatformOwner(ctx.user.role);
        return db.getFinancialSummary();
      }
    ),
    payments: withPermission("PLATFORM_SERVICES_MANAGE")
      .input(
        z
          .object({ limit: z.number().int().min(1).max(200).default(50) })
          .optional()
      )
      .query(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        return db.listRecentPayments(input?.limit ?? 50);
      }),
    plans: router({
      list: withPermission("PLATFORM_SERVICES_MANAGE").query(
        async ({ ctx }) => {
          ensurePlatformOwner(ctx.user.role);
          return db.listSubscriptionPlans();
        }
      ),
      create: withPermission("PLATFORM_SERVICES_MANAGE")
        .input(
          z.object({
            name: z.string().trim().min(2).max(180),
            code: z
              .string()
              .trim()
              .min(2)
              .max(80)
              .regex(/^[A-Za-z0-9_-]+$/),
            price: z.string().regex(/^\d+(\.\d{1,2})?$/),
            durationDays: z.number().int().positive().max(3650),
            lessonLimit: z.number().int().min(0).max(100000),
          })
        )
        .mutation(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          const plan = await db.createSubscriptionPlan({
            ...input,
            active: true,
          });
          await db.createAuditLog({
            actorUserId: ctx.user.id,
            actorName: ctx.user.name || "Platform Owner",
            action: "CREATE_SUBSCRIPTION_PLAN",
            entityType: "subscription_plan",
            entityId: String(plan?.id),
            details: JSON.stringify(input),
          });
          return plan;
        }),
      update: withPermission("PLATFORM_SERVICES_MANAGE")
        .input(
          z.object({
            id: z.number().int().positive(),
            name: z.string().trim().min(2).max(180).optional(),
            price: z
              .string()
              .regex(/^\d+(\.\d{1,2})?$/)
              .optional(),
            durationDays: z.number().int().positive().max(3650).optional(),
            lessonLimit: z.number().int().min(0).max(100000).optional(),
            active: z.boolean().optional(),
          })
        )
        .mutation(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          const { id, ...changes } = input;
          const plan = await db.updateSubscriptionPlan(id, changes);
          await db.createAuditLog({
            actorUserId: ctx.user.id,
            actorName: ctx.user.name || "Platform Owner",
            action: "UPDATE_SUBSCRIPTION_PLAN",
            entityType: "subscription_plan",
            entityId: String(id),
            details: JSON.stringify(changes),
          });
          return plan;
        }),
    }),
    discounts: router({
      list: withPermission("PLATFORM_SERVICES_MANAGE").query(
        async ({ ctx }) => {
          ensurePlatformOwner(ctx.user.role);
          return db.listDiscountCodes();
        }
      ),
      create: withPermission("PLATFORM_SERVICES_MANAGE")
        .input(
          z.object({
            code: z
              .string()
              .trim()
              .min(2)
              .max(80)
              .regex(/^[A-Za-z0-9_-]+$/),
            discountType: z.enum(["percentage", "fixed"]),
            value: z.string().regex(/^\d+(\.\d{1,2})?$/),
            maxUses: z.number().int().positive().optional(),
            expiresAt: z.date().optional(),
          })
        )
        .mutation(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          if (input.discountType === "percentage" && Number(input.value) > 100)
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "نسبة الخصم لا يمكن أن تتجاوز 100%",
            });
          const discount = await db.createDiscountCode({
            ...input,
            active: true,
            usedCount: 0,
          });
          await db.createAuditLog({
            actorUserId: ctx.user.id,
            actorName: ctx.user.name || "Platform Owner",
            action: "CREATE_DISCOUNT_CODE",
            entityType: "discount_code",
            entityId: String(discount?.id),
            details: JSON.stringify({ ...input, value: "redacted" }),
          });
          return discount;
        }),
    }),
    offers: router({
      list: withPermission("offers.view").query(async ({ ctx }) => {
        ensurePlatformOwner(ctx.user.role);
        return Promise.all(
          (await db.listOffers()).map(async offer => ({
            offer,
            tiers: await db.listOfferTiers(offer.id),
            rules: await db.listOfferRules(offer.id),
          }))
        );
      }),
      usage: withPermission("offers.view_usage")
        .input(z.object({ offerId: z.number().int().positive() }))
        .query(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          return db.listOfferUsage(input.offerId);
        }),
      create: withPermission("offers.create")
        .input(
          z.object({
            name: z.string().trim().min(2).max(180),
            description: z.string().trim().max(2000).nullable().optional(),
            code: z
              .string()
              .trim()
              .min(2)
              .max(80)
              .regex(/^[A-Za-z0-9_-]+$/),
            offerType: z.enum([
              "percentage",
              "fixed",
              "lesson_count",
              "teacher_tier",
              "package_price",
            ]),
            targetType: z
              .enum(["all", "organization", "branch", "student"])
              .default("all"),
            targetId: z.number().int().positive().nullable().optional(),
            percentage: z
              .string()
              .regex(/^\d+(\.\d{1,2})?$/)
              .nullable()
              .optional(),
            fixedAmount: z
              .string()
              .regex(/^\d+(\.\d{1,2})?$/)
              .nullable()
              .optional(),
            lessonLimit: z.number().int().positive().nullable().optional(),
            validFrom: z.date().nullable().optional(),
            validUntil: z.date().nullable().optional(),
            priority: z.number().int().min(0).max(100000).default(0),
            maxUses: z.number().int().positive().nullable().optional(),
            allowOncePerStudent: z.boolean().default(true),
            stackable: z.boolean().default(false),
            tiers: z.array(offerTierSchema).max(50).default([]),
            rules: z.array(offerRuleSchema).max(20).default([]),
          })
        )
        .mutation(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          if (
            input.offerType === "percentage" &&
            Number(input.percentage || 0) > 100
          )
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "نسبة العرض لا يمكن أن تتجاوز 100%",
            });
          if (
            ["teacher_tier", "package_price"].includes(input.offerType) &&
            !input.tiers.length
          )
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "أضف شريحة سعرية واحدة على الأقل",
            });
          if (
            input.validFrom &&
            input.validUntil &&
            input.validUntil <= input.validFrom
          )
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "نهاية العرض يجب أن تكون بعد بدايته",
            });
          const { tiers, rules, ...offerInput } = input;
          const created = await db.createOffer(offerInput, tiers, rules);
          await platformAudit(
            ctx,
            "CREATE_OFFER",
            "offer",
            String(created.offer?.id),
            null,
            { ...input, tiers: input.tiers.length, rules: input.rules.length }
          );
          return created;
        }),
      update: withPermission("offers.update")
        .input(
          z.object({
            id: z.number().int().positive(),
            name: z.string().trim().min(2).max(180).optional(),
            description: z.string().trim().max(2000).nullable().optional(),
            active: z.boolean().optional(),
            percentage: z
              .string()
              .regex(/^\d+(\.\d{1,2})?$/)
              .nullable()
              .optional(),
            fixedAmount: z
              .string()
              .regex(/^\d+(\.\d{1,2})?$/)
              .nullable()
              .optional(),
            validFrom: z.date().nullable().optional(),
            validUntil: z.date().nullable().optional(),
            priority: z.number().int().min(0).max(100000).optional(),
            maxUses: z.number().int().positive().nullable().optional(),
            allowOncePerStudent: z.boolean().optional(),
            stackable: z.boolean().optional(),
            tiers: z.array(offerTierSchema).max(50).optional(),
            rules: z.array(offerRuleSchema).max(20).optional(),
          })
        )
        .mutation(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          if (
            input.percentage !== undefined &&
            input.percentage !== null &&
            Number(input.percentage) > 100
          )
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "نسبة العرض لا يمكن أن تتجاوز 100%",
            });
          if (
            input.validFrom &&
            input.validUntil &&
            input.validUntil <= input.validFrom
          )
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "نهاية العرض يجب أن تكون بعد بدايتها",
            });
          const { id, tiers, rules, ...changes } = input;
          const updated = await db.updateOffer(id, changes, tiers, rules);
          await platformAudit(ctx, "UPDATE_OFFER", "offer", String(id), null, {
            changes,
            tierCount: tiers?.length,
            ruleCount: rules?.length,
          });
          return updated;
        }),
      enable: withPermission("offers.enable")
        .input(z.object({ id: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          const updated = await db.updateOffer(input.id, { active: true });
          await platformAudit(
            ctx,
            "ENABLE_OFFER",
            "offer",
            String(input.id),
            null,
            { active: true }
          );
          return updated;
        }),
      disable: withPermission("offers.disable")
        .input(z.object({ id: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          const updated = await db.updateOffer(input.id, { active: false });
          await platformAudit(
            ctx,
            "DISABLE_OFFER",
            "offer",
            String(input.id),
            null,
            { active: false }
          );
          return updated;
        }),
    }),
  }),
  modules: router({
    list: withPermission("PLATFORM_FEATURES_VIEW").query(async ({ ctx }) => {
      ensurePlatformOwner(ctx.user.role);
      return db.listPlatformModules();
    }),
    create: withPermission("PLATFORM_FEATURES_CREATE")
      .input(
        z.object({
          moduleKey: z
            .string()
            .trim()
            .min(2)
            .max(120)
            .regex(/^[a-z][a-z0-9_.-]*$/),
          name: z.string().trim().min(2).max(180),
          description: z.string().trim().max(2000).optional(),
          enabled: z.boolean().default(false),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const module = await db.createPlatformModule({
          ...input,
          createdBy: ctx.user.id,
          updatedBy: ctx.user.id,
        });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "CREATE_PLATFORM_MODULE",
          entityType: "platform_module",
          entityId: String(module?.id),
          details: JSON.stringify(input),
        });
        return module;
      }),
    update: withPermission("PLATFORM_FEATURES_UPDATE")
      .input(
        z.object({
          id: z.number().int().positive(),
          name: z.string().trim().min(2).max(180).optional(),
          description: z.string().trim().max(2000).nullable().optional(),
          enabled: z.boolean().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const { id, ...changes } = input;
        const module = await db.updatePlatformModule(id, {
          ...changes,
          updatedBy: ctx.user.id,
        });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "UPDATE_PLATFORM_MODULE",
          entityType: "platform_module",
          entityId: String(id),
          details: JSON.stringify(changes),
        });
        return module;
      }),
    archive: withPermission("PLATFORM_FEATURES_DELETE")
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const module = await db.archivePlatformModule(input.id, ctx.user.id);
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "ARCHIVE_PLATFORM_MODULE",
          entityType: "platform_module",
          entityId: String(input.id),
          details: JSON.stringify({ archived: true, enabled: false }),
        });
        return module;
      }),
  }),
  features: router({
    list: withPermission("PLATFORM_FEATURES_VIEW").query(async ({ ctx }) => {
      ensurePlatformOwner(ctx.user.role);
      return db.listPlatformFeatures();
    }),
    create: withPermission("PLATFORM_FEATURES_CREATE")
      .input(
        z
          .object({
            featureKey: z
              .string()
              .trim()
              .min(2)
              .max(120)
              .regex(/^[a-z][a-z0-9_.-]*$/),
            name: z.string().trim().min(2).max(180),
            description: z.string().trim().max(2000).optional(),
            category: z.string().trim().min(2).max(60).default("system"),
            visibility: visibility.default("platform_owner"),
            enabled: z.boolean().default(false),
            startsAt: z.date().nullable().optional(),
            expiresAt: z.date().nullable().optional(),
          })
          .refine(
            value =>
              !value.startsAt ||
              !value.expiresAt ||
              value.expiresAt > value.startsAt,
            "نهاية الخصيصة يجب أن تكون بعد بدايتها"
          )
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const feature = await db.createPlatformFeature({
          ...input,
          createdBy: ctx.user.id,
          updatedBy: ctx.user.id,
        });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "CREATE_PLATFORM_FEATURE",
          entityType: "platform_feature",
          entityId: String(feature?.id),
          details: JSON.stringify({
            featureKey: input.featureKey,
            category: input.category,
            visibility: input.visibility,
            enabled: input.enabled,
            startsAt: input.startsAt,
            expiresAt: input.expiresAt,
          }),
        });
        return feature;
      }),
    update: withPermission("PLATFORM_FEATURES_UPDATE")
      .input(
        z
          .object({
            id: featureId,
            name: z.string().trim().min(2).max(180).optional(),
            description: z.string().trim().max(2000).nullable().optional(),
            category: z.string().trim().min(2).max(60).optional(),
            visibility: visibility.optional(),
            enabled: z.boolean().optional(),
            startsAt: z.date().nullable().optional(),
            expiresAt: z.date().nullable().optional(),
            confirmationPassword: z.string().min(1).max(256).optional(),
          })
          .refine(
            value =>
              !value.startsAt ||
              !value.expiresAt ||
              value.expiresAt > value.startsAt,
            "نهاية الخصيصة يجب أن تكون بعد بدايتها"
          )
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const current = await db.getPlatformFeature(input.id);
        if (!current)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "خاصية المنصة غير موجودة",
          });
        const { id, confirmationPassword, ...changes } = input;
        if (
          current.enabled &&
          changes.enabled === false &&
          sensitiveFeatureKeys.has(current.featureKey) &&
          !verifyPlatformOwnerConfirmationPassword(confirmationPassword ?? "")
        ) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "كلمة مرور حساب المالك غير صحيحة أو غير مهيأة",
          });
        }
        const updated = await db.updatePlatformFeature(id, {
          ...changes,
          updatedBy: ctx.user.id,
        });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "UPDATE_PLATFORM_FEATURE",
          entityType: "platform_feature",
          entityId: String(id),
          details: JSON.stringify({ changes }),
        });
        return updated;
      }),
    archive: withPermission("PLATFORM_FEATURES_DELETE")
      .input(z.object({ id: featureId }))
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const updated = await db.archivePlatformFeature(input.id, ctx.user.id);
        if (!updated)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "خاصية المنصة غير موجودة",
          });
        await db.createAuditLog({
          actorUserId: ctx.user.id,
          actorName: ctx.user.name || "Platform Owner",
          action: "ARCHIVE_PLATFORM_FEATURE",
          entityType: "platform_feature",
          entityId: String(input.id),
          details: JSON.stringify({ archived: true, enabled: false }),
        });
        return updated;
      }),
  }),
  access: router({
    list: withPermission("PLATFORM_FEATURES_VIEW")
      .input(z.object({ featureId }))
      .query(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        return db.listPlatformFeatureAccess(input.featureId);
      }),
    grant: withPermission("PLATFORM_FEATURES_UPDATE")
      .input(
        z
          .object({
            featureId,
            subjectType: z.enum(["user", "employee", "organization"]),
            subjectId: z.string().trim().min(1).max(120),
            enabled: z.boolean().default(true),
            startsAt: z.date().nullable().optional(),
            expiresAt: z.date().nullable().optional(),
          })
          .refine(
            value =>
              !value.startsAt ||
              !value.expiresAt ||
              value.expiresAt > value.startsAt,
            "نهاية الإتاحة يجب أن تكون بعد بدايتها"
          )
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const result = await db.grantPlatformFeatureAccess({
          ...input,
          createdBy: ctx.user.id,
        });
        await platformAudit(
          ctx,
          "GRANT_PLATFORM_FEATURE_ACCESS",
          "platform_feature_access",
          String(input.featureId),
          null,
          input
        );
        return result;
      }),
    dependencies: router({
      list: withPermission("PLATFORM_FEATURES_VIEW")
        .input(z.object({ featureId: featureId.optional() }).optional())
        .query(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          return db.listPlatformFeatureDependencies(input?.featureId);
        }),
      create: withPermission("PLATFORM_FEATURES_UPDATE")
        .input(z.object({ featureId, requiresFeatureId: featureId }))
        .mutation(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          if (input.featureId === input.requiresFeatureId)
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "لا يمكن للخاصية الاعتماد على نفسها",
            });
          const result = await db.createPlatformFeatureDependency({
            ...input,
            createdBy: ctx.user.id,
          });
          await platformAudit(
            ctx,
            "CREATE_PLATFORM_FEATURE_DEPENDENCY",
            "platform_feature_dependency",
            `${input.featureId}:${input.requiresFeatureId}`,
            null,
            input
          );
          return result;
        }),
      remove: withPermission("PLATFORM_FEATURES_UPDATE")
        .input(z.object({ featureId, requiresFeatureId: featureId }))
        .mutation(async ({ ctx, input }) => {
          ensurePlatformOwner(ctx.user.role);
          const result = await db.deletePlatformFeatureDependency(
            input.featureId,
            input.requiresFeatureId
          );
          await platformAudit(
            ctx,
            "DELETE_PLATFORM_FEATURE_DEPENDENCY",
            "platform_feature_dependency",
            `${input.featureId}:${input.requiresFeatureId}`,
            input,
            null
          );
          return result;
        }),
    }),
    revoke: withPermission("PLATFORM_FEATURES_UPDATE")
      .input(
        z.object({
          featureId,
          subjectType: z.enum(["user", "employee", "organization"]),
          subjectId: z.string().trim().min(1).max(120),
        })
      )
      .mutation(async ({ ctx, input }) => {
        ensurePlatformOwner(ctx.user.role);
        const result = await db.revokePlatformFeatureAccess(
          input.featureId,
          input.subjectType,
          input.subjectId
        );
        await platformAudit(
          ctx,
          "REVOKE_PLATFORM_FEATURE_ACCESS",
          "platform_feature_access",
          String(input.featureId),
          input,
          null
        );
        return result;
      }),
  }),
});
