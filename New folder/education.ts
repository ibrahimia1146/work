import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { router } from "./_core/trpc";
import {
  assertEmployeeBranchAccess,
  withAnyPermission,
  withPermission,
} from "./management";
import { requireFeature } from "./featureGate";
import * as db from "./educationDb";
import { createAuditLog } from "./db";
import * as coreDb from "./db";
import { getWeeklyLessonDates } from "../shared/eduHub";

const egyptianPhone = z
  .string()
  .trim()
  .regex(/^01[0125]\d{8}$/, "رقم الهاتف المصري غير صحيح");
const fullName = z
  .string()
  .trim()
  .min(8, "برجاء إدخال اسم كامل")
  .max(255)
  .refine(
    value =>
      !/[0-9]/.test(value) &&
      !/[!\"#$%&'()*+,./:;<=>?@[\\\]^_`{|}~-]/.test(value),
    "الاسم يجب أن يحتوي على حروف ومسافات فقط"
  );
const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("البريد الإلكتروني غير صحيح")
  .optional()
  .or(z.literal(""));
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "الوقت يجب أن يكون بصيغة HH:MM");
const decimalValue = z
  .union([z.string(), z.number()])
  .transform(value => String(value))
  .refine(value => /^\d+(\.\d{1,2})?$/.test(value), "القيمة المالية غير صحيحة");
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "التاريخ يجب أن يكون بصيغة YYYY-MM-DD");

export function normalizeTeacherUpdateInput<
  T extends {
    id: number;
    fullName?: string;
    phone?: string;
    email?: string;
    defaultLessonPrice?: string | number;
  },
>(input: T): T {
  return {
    ...input,
    fullName: input.fullName?.trim(),
    phone: input.phone?.trim(),
    email: input.email?.trim().toLowerCase(),
    defaultLessonPrice:
      input.defaultLessonPrice === undefined
        ? undefined
        : String(input.defaultLessonPrice),
  };
}

async function audit(
  ctx: any,
  action: string,
  entityType: string,
  entityId: string | undefined,
  details: unknown
) {
  await createAuditLog({
    actorUserId: ctx.user.id,
    actorName: ctx.user.name || "Unknown",
    action,
    entityType,
    entityId,
    details: JSON.stringify(details),
  });
}

const academicFieldConfig = [
  ["educationalStage", "stage", "المرحلة المحددة غير موجودة في الإعدادات"],
  ["educationSystem", "system", "النظام المحدد غير موجود في الإعدادات"],
  ["grade", "grade", "الصف المحدد غير موجود في الإعدادات"],
  ["academicTrack", "track", "التخصص المحدد غير موجود في الإعدادات"],
  ["section", "section", "الشعبة المحددة غير موجودة في الإعدادات"],
] as const;

async function validateAcademicClassification(
  values: Partial<{
    educationalStage: string;
    educationSystem: string;
    grade: string;
    academicTrack: string;
    section: string;
  }>
) {
  for (const [field, category, message] of academicFieldConfig) {
    const value = values[field];
    if (value && !(await db.isAcademicOptionConfigured(category, value)))
      throw new TRPCError({ code: "BAD_REQUEST", message });
  }
}

export const educationRouter = router({
  academicOptions: router({
    list: withPermission("SYSTEM_SETTINGS")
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
        await requireFeature(ctx, "academic_settings");
        return db.listAcademicOptions(input?.category, input?.parentKey);
      }),
    upsert: withPermission("SYSTEM_SETTINGS")
      .input(
        z.object({
          category: z.enum(["stage", "system", "grade", "track", "section"]),
          parentKey: z.string().trim().max(120).nullable().optional(),
          optionKey: z.string().trim().min(1).max(120),
          label: z.string().trim().min(2).max(180),
          active: z.boolean().default(true),
          sortOrder: z.number().int().min(0).max(10000).default(0),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "academic_settings");
        const option = await db.upsertAcademicOption(input);
        await audit(
          ctx,
          "UPSERT_ACADEMIC_OPTION",
          "academicOption",
          `${input.category}:${input.optionKey}`,
          input
        );
        return option;
      }),
  }),
  duplicateRules: router({
    list: withPermission("SYSTEM_SETTINGS").query(() =>
      db.listDuplicateRules()
    ),
    upsert: withPermission("SYSTEM_SETTINGS")
      .input(
        z.object({
          policyKey: z.string().trim().min(2).max(120).default("DEFAULT"),
          enforceAccountEmailUnique: z.boolean(),
          enforceEmployeePhoneUnique: z.boolean(),
          enforceTeacherEmailUnique: z.boolean(),
          enforceTeacherPhoneUnique: z.boolean(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const previous = await db.getDuplicateRules(input.policyKey);
        const rule = await db.upsertDuplicateRules({
          ...input,
          updatedBy: ctx.user.id,
        });
        await audit(
          ctx,
          "UPDATE_DUPLICATE_RULES",
          "duplicateRules",
          input.policyKey,
          { old: previous ?? null, new: input }
        );
        return rule;
      }),
  }),
  featureFlags: router({
    list: withPermission("MANAGE_FEATURE_FLAGS").query(() =>
      db.listFeatureFlags()
    ),
    set: withPermission("MANAGE_FEATURE_FLAGS")
      .input(
        z.object({
          featureKey: z.string().trim().min(2).max(120),
          enabled: z.boolean(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const flag = await db.setFeatureFlag(
          input.featureKey,
          input.enabled,
          ctx.user.id
        );
        await audit(
          ctx,
          "UPDATE_FEATURE_FLAG",
          "featureFlag",
          input.featureKey,
          { reason: "ADMIN_UPDATE", new: input }
        );
        return flag;
      }),
  }),
  absencePolicies: router({
    list: withPermission("MANAGE_FEATURE_FLAGS").query(async ({ ctx }) => {
      await requireFeature(ctx, "absence_policies");
      return db.listAbsencePolicies();
    }),
    upsert: withPermission("MANAGE_FEATURE_FLAGS")
      .input(
        z.object({
          policyKey: z.string().trim().min(2).max(120),
          lateThresholdMinutes: z.number().int().min(0).max(1440),
          autoMarkAbsent: z.boolean(),
          active: z.boolean(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "absence_policies");
        const previous = (await db.listAbsencePolicies()).find(
          policy => policy.policyKey === input.policyKey
        );
        const policy = await db.upsertAbsencePolicy({
          ...input,
          updatedBy: ctx.user.id,
        });
        await audit(
          ctx,
          "UPDATE_ABSENCE_POLICY",
          "absencePolicy",
          input.policyKey,
          { reason: "ADMIN_UPDATE", old: previous ?? null, new: input }
        );
        return policy;
      }),
  }),
  teachers: router({
    list: withPermission("VIEW_TEACHERS").query(async ({ ctx }) => {
      await requireFeature(ctx, "teachers");
      return db.listTeachers();
    }),
    create: withPermission("CREATE_TEACHERS")
      .input(
        z.object({
          fullName,
          phone: egyptianPhone.optional(),
          email,
          username: z
            .string()
            .trim()
            .min(3)
            .max(120)
            .regex(/^[a-zA-Z0-9._-]+$/)
            .optional(),
          profilePhoto: z.string().url().max(2000).optional(),
          accountStatus: z
            .enum(["active", "disabled", "suspended"])
            .default("active"),
          defaultLessonPrice: decimalValue.default("0"),
          monthlyLessonLimit: z.number().int().min(0).max(100000).default(0),
          extraLessons: z.number().int().min(0).max(100000).default(0),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "teachers");
        try {
          const duplicatePolicy = await db.getDuplicateRules();
          if (
            duplicatePolicy?.enforceTeacherEmailUnique &&
            input.email &&
            (await coreDb.findDuplicateTeacherContact("email", input.email))
          )
            throw new TRPCError({
              code: "CONFLICT",
              message: "البريد الإلكتروني للمدرس مستخدم بالفعل",
            });
          if (
            duplicatePolicy?.enforceTeacherPhoneUnique &&
            input.phone &&
            (await coreDb.findDuplicateTeacherContact("phone", input.phone))
          )
            throw new TRPCError({
              code: "CONFLICT",
              message: "هاتف المدرس مستخدم بالفعل",
            });
          const teacher = await db.createTeacher(input);
          if (!teacher)
            throw new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: "تعذر إنشاء المدرس",
            });
          const month = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Africa/Cairo",
            year: "numeric",
            month: "2-digit",
          })
            .format(new Date())
            .slice(0, 7);
          await db.upsertTeacherQuota({
            teacherId: teacher.id,
            month,
            monthlyLimit: input.monthlyLessonLimit,
            extraLessons: input.extraLessons,
            usedLessons: 0,
          });
          await audit(ctx, "CREATE_TEACHER", "teacher", String(teacher.id), {
            fullName: teacher.fullName,
          });
          return teacher;
        } catch (error: any) {
          if (/duplicate|unique/i.test(String(error?.message || error)))
            throw new TRPCError({
              code: "CONFLICT",
              message: "بيانات المدرس مستخدمة بالفعل",
            });
          throw error;
        }
      }),
    update: withPermission("EDIT_TEACHERS")
      .input(
        z.object({
          id: z
            .number()
            .refine(
              value => Number.isSafeInteger(value) && value > 0,
              "معرّف المدرس غير صحيح"
            ),
          fullName: fullName.optional(),
          phone: egyptianPhone.optional(),
          email,
          username: z
            .string()
            .trim()
            .min(3)
            .max(120)
            .regex(/^[a-zA-Z0-9._-]+$/)
            .optional(),
          profilePhoto: z.string().url().max(2000).nullable().optional(),
          accountStatus: z.enum(["active", "disabled", "suspended"]).optional(),
          defaultLessonPrice: decimalValue.optional(),
          monthlyLessonLimit: z.number().int().min(0).max(100000).optional(),
          extraLessons: z.number().int().min(0).max(100000).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "teachers");
        if (!Number.isSafeInteger(input.id) || input.id <= 0)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "معرّف المدرس غير صحيح",
          });
        const { id, ...changes } = normalizeTeacherUpdateInput(input);
        const previous = await db.getTeacher(id);
        if (!previous)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "المدرس غير موجود",
          });
        const duplicatePolicy = await db.getDuplicateRules();
        if (
          duplicatePolicy?.enforceTeacherEmailUnique &&
          changes.email &&
          (await coreDb.findDuplicateTeacherContact("email", changes.email, id))
        )
          throw new TRPCError({
            code: "CONFLICT",
            message: "البريد الإلكتروني للمدرس مستخدم بالفعل",
          });
        if (
          duplicatePolicy?.enforceTeacherPhoneUnique &&
          changes.phone &&
          (await coreDb.findDuplicateTeacherContact("phone", changes.phone, id))
        )
          throw new TRPCError({
            code: "CONFLICT",
            message: "هاتف المدرس مستخدم بالفعل",
          });
        const teacher = await db.updateTeacher(id, changes);
        await audit(ctx, "UPDATE_TEACHER", "teacher", String(id), {
          reason: "ADMIN_UPDATE",
          old: previous,
          new: changes,
        });
        return teacher;
      }),
    assignments: router({
      list: withPermission("VIEW_TEACHERS")
        .input(z.object({ teacherId: z.number().int().positive() }))
        .query(({ input }) => db.listTeacherAssignments(input.teacherId)),
      create: withPermission("EDIT_TEACHERS")
        .input(
          z.object({
            teacherId: z.number().int().positive(),
            courseId: z.number().int().positive(),
            educationalStage: z.string().trim().min(2).max(50),
            grade: z.string().trim().min(2).max(100),
            educationSystem: z.string().trim().max(100).optional(),
            academicTrack: z.string().trim().max(100).optional(),
            section: z.string().trim().max(100).optional(),
          })
        )
        .mutation(async ({ ctx, input }) => {
          if (
            input.academicTrack &&
            !(await db.isAcademicOptionConfigured("track", input.academicTrack))
          )
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "التخصص المحدد غير موجود في الإعدادات",
            });
          if (
            input.section &&
            !(await db.isAcademicOptionConfigured("section", input.section))
          )
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "الشعبة المحددة غير موجودة في الإعدادات",
            });
          const result = await db.createTeacherAssignment(input);
          await audit(
            ctx,
            "CREATE_TEACHER_ASSIGNMENT",
            "teacherAssignment",
            String(input.teacherId),
            input
          );
          return result;
        }),
    }),
    schedules: router({
      list: withPermission("VIEW_TEACHERS")
        .input(z.object({ teacherId: z.number().int().positive() }))
        .query(({ input }) => db.listTeacherSchedules(input.teacherId)),
      create: withPermission("EDIT_TEACHERS")
        .input(
          z.object({
            teacherId: z.number().int().positive(),
            dayOfWeek: z.number().int().min(0).max(6),
            startTime: time,
            endTime: time,
            active: z.boolean().default(true),
          })
        )
        .mutation(async ({ ctx, input }) => {
          if (input.startTime >= input.endTime)
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "وقت النهاية يجب أن يكون بعد البداية",
            });
          const result = await db.createTeacherSchedule(input);
          await audit(
            ctx,
            "CREATE_TEACHER_SCHEDULE",
            "teacherSchedule",
            String(input.teacherId),
            input
          );
          return result;
        }),
    }),
  }),
  plans: router({
    list: withPermission("VIEW_STUDENTS").query(async ({ ctx }) => {
      await requireFeature(ctx, "subscriptions");
      return coreDb.listSubscriptionPlans();
    }),
  }),
  offers: router({
    eligible: withPermission("VIEW_OFFERS")
      .input(z.object({ studentId: z.string().trim().min(1).max(50) }))
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "subscriptions");
        return coreDb.getEligibleOffers(input.studentId);
      }),
  }),
  subscriptions: router({
    list: withPermission("VIEW_STUDENTS")
      .input(z.object({ studentId: z.string().trim().min(1).max(50) }))
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "subscriptions");
        return coreDb.listStudentSubscriptions(input.studentId);
      }),
    selectionOptions: withPermission("VIEW_STUDENTS")
      .input(z.object({ studentId: z.string().trim().min(1).max(50) }))
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "subscriptions");
        return coreDb.listEligibleTeacherSelections(input.studentId);
      }),
    quote: withPermission("VIEW_STUDENTS")
      .input(
        z.object({
          studentId: z.string().trim().min(1).max(50),
          planId: z.number().int().positive(),
          offerId: z.number().int().positive().optional(),
          selections: z
            .array(
              z.object({
                teacherId: z.number().int().positive(),
                courseId: z.number().int().positive(),
                scheduleId: z.number().int().positive().nullable().optional(),
              })
            )
            .max(100)
            .default([]),
        })
      )
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "subscriptions");
        const plan = await coreDb.getSubscriptionPlan(input.planId);
        if (!plan || !plan.active)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "الباقة غير موجودة أو غير مفعلة",
          });
        await coreDb.validateStudentSubscriptionSelections(
          input.studentId,
          input.selections
        );
        const offer = input.offerId
          ? (await coreDb.getEligibleOffers(input.studentId)).find(
              candidate => candidate.id === input.offerId
            )
          : undefined;
        if (input.offerId && !offer)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "العرض غير متاح لهذا الطالب أو انتهت صلاحيته",
          });
        const tiers = offer ? await coreDb.listOfferTiers(offer.id) : [];
        const tier =
          offer && ["teacher_tier", "package_price"].includes(offer.offerType)
            ? tiers.find(
                candidate =>
                  input.selections.length >= candidate.minTeachers &&
                  (candidate.maxTeachers === null ||
                    input.selections.length <= candidate.maxTeachers)
              )
            : undefined;
        if (
          offer &&
          ["teacher_tier", "package_price"].includes(offer.offerType) &&
          !tier
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "لا توجد شريحة سعرية مطابقة لعدد المدرسين المختارين",
          });
        const pricing = offer
          ? await coreDb.calculateOfferPrice({
              planPrice: String(plan.price),
              offer,
              tier,
            })
          : {
              grossAmount: Number(plan.price).toFixed(2),
              discountAmount: "0.00",
              finalAmount: Number(plan.price).toFixed(2),
            };
        return {
          plan,
          offer: offer ?? null,
          tier: tier ?? null,
          selections: input.selections,
          pricing,
        };
      }),
    activate: withPermission("EDIT_STUDENT")
      .input(
        z.object({
          studentId: z.string().trim().min(1).max(50),
          planId: z.number().int().positive(),
          amount: decimalValue.optional(),
          offerId: z.number().int().positive().optional(),
          teacherCount: z.number().int().min(0).max(10000).optional(),
          selections: z
            .array(
              z.object({
                teacherId: z.number().int().positive(),
                courseId: z.number().int().positive(),
                scheduleId: z.number().int().positive().nullable().optional(),
              })
            )
            .max(100)
            .default([]),
          paymentMethod: z.string().trim().min(2).max(50),
          reference: z.string().trim().max(100).optional(),
          startsAt: z.date(),
          endsAt: z.date(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "subscriptions");
        if (input.endsAt <= input.startsAt)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "تاريخ انتهاء الاشتراك يجب أن يكون بعد تاريخ البداية",
          });
        const student = await coreDb.getStudentByStudentId(input.studentId);
        if (!student)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الطالب غير موجود",
          });
        const plan = await coreDb.getSubscriptionPlan(input.planId);
        if (!plan || !plan.active)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "الباقة غير موجودة أو غير مفعلة",
          });
        try {
          await coreDb.validateStudentSubscriptionSelections(
            input.studentId,
            input.selections
          );
        } catch (error) {
          const message = String((error as Error)?.message || error);
          const translated =
            message === "DUPLICATE_SELECTION"
              ? "لا يمكن تكرار المدرس والمادة"
              : message === "TEACHER_SUBJECT_NOT_ELIGIBLE"
                ? "أحد المدرسين أو المواد لا يطابق الملف الأكاديمي للطالب"
                : message === "SCHEDULE_NOT_ELIGIBLE"
                  ? "الموعد المحدد غير متاح لهذا المدرس"
                  : "تعذر التحقق من اختيارات الاشتراك";
          throw new TRPCError({ code: "BAD_REQUEST", message: translated });
        }
        const offer = input.offerId
          ? (await coreDb.getEligibleOffers(input.studentId)).find(
              candidate => candidate.id === input.offerId
            )
          : undefined;
        if (input.offerId && !offer)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "العرض غير متاح لهذا الطالب أو انتهت صلاحيته",
          });
        if (
          input.teacherCount !== undefined &&
          input.teacherCount !== input.selections.length
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "عدد المدرسين لا يطابق الاختيارات الفعلية",
          });
        if (
          offer &&
          ["teacher_tier", "package_price"].includes(offer.offerType) &&
          !input.selections.length
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "يجب اختيار المدرسين قبل تطبيق هذا العرض",
          });
        const tiers = offer ? await coreDb.listOfferTiers(offer.id) : [];
        const tier =
          offer && ["teacher_tier", "package_price"].includes(offer.offerType)
            ? tiers.find(
                candidate =>
                  input.selections.length >= candidate.minTeachers &&
                  (candidate.maxTeachers === null ||
                    input.selections.length <= candidate.maxTeachers)
              )
            : undefined;
        if (
          offer &&
          ["teacher_tier", "package_price"].includes(offer.offerType) &&
          !tier
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "لا توجد شريحة سعرية مطابقة لعدد المدرسين المختارين",
          });
        const pricing = offer
          ? await coreDb.calculateOfferPrice({
              planPrice: String(plan.price),
              offer,
              tier,
            })
          : {
              grossAmount: Number(plan.price).toFixed(2),
              discountAmount: "0.00",
              finalAmount: Number(plan.price).toFixed(2),
            };
        const snapshot = JSON.stringify({
          planId: plan.id,
          planCode: plan.code,
          planName: plan.name,
          listPrice: pricing.grossAmount,
          offerId: offer?.id ?? null,
          offerCode: offer?.code ?? null,
          offerName: offer?.name ?? null,
          discount: pricing.discountAmount,
          finalPrice: pricing.finalAmount,
          teacherCount: input.selections.length,
          selectedTeachers: input.selections.map(
            selection => selection.teacherId
          ),
          selectedSubjects: input.selections.map(
            selection => selection.courseId
          ),
          selectedSchedules: input.selections.map(
            selection => selection.scheduleId ?? null
          ),
          calculatedAt: new Date().toISOString(),
        });
        try {
          const subscription = offer
            ? await coreDb.redeemOfferAndSubscription({
                studentId: input.studentId,
                planId: input.planId,
                offerId: offer.id,
                paymentMethod: input.paymentMethod,
                reference: input.reference,
                startsAt: input.startsAt,
                endsAt: input.endsAt,
                pricing,
                pricingSnapshot: snapshot,
                selections: input.selections,
              })
            : await coreDb.createPaymentAndSubscription(
                {
                  studentId: input.studentId,
                  amount: pricing.finalAmount,
                  paymentMethod: input.paymentMethod,
                  reference: input.reference,
                  status: "completed",
                  paymentDate: new Date(),
                },
                {
                  studentId: input.studentId,
                  planId: input.planId,
                  startsAt: input.startsAt,
                  endsAt: input.endsAt,
                  grossAmount: pricing.grossAmount,
                  discountAmount: pricing.discountAmount,
                  finalAmount: pricing.finalAmount,
                  pricingSnapshot: snapshot,
                },
                input.selections
              );
          await createAuditLog({
            actorUserId: ctx.user.id,
            actorName: ctx.user.name || "Unknown",
            action: "ACTIVATE_STUDENT_SUBSCRIPTION",
            entityType: "student_subscription",
            entityId: String(subscription?.id),
            details: JSON.stringify({
              studentId: input.studentId,
              planId: input.planId,
              offerId: offer?.id ?? null,
              amount: pricing.finalAmount,
              teacherCount: input.selections.length,
            }),
          });
          return subscription;
        } catch (error) {
          const message = String((error as Error)?.message || error);
          const translated =
            message === "OFFER_ALREADY_USED"
              ? "لا يمكن للطالب استخدام هذا العرض مرة أخرى"
              : message === "OFFER_PRICE_CHANGED"
                ? "تغير سعر العرض، أعد حساب السعر قبل التأكيد"
                : message === "STUDENT_NOT_ELIGIBLE"
                  ? "الطالب غير مؤهل لهذا العرض"
                  : message === "OFFER_UNAVAILABLE"
                    ? "العرض لم يعد متاحًا"
                    : message === "TIER_NOT_FOUND"
                      ? "لا توجد شريحة سعرية مناسبة"
                      : "تعذر إنشاء الاشتراك";
          throw new TRPCError({ code: "BAD_REQUEST", message: translated });
        }
      }),
  }),
  branches: router({
    list: withPermission("VIEW_LESSONS").query(() => coreDb.listBranches()),
  }),
  rooms: router({
    list: withPermission("VIEW_LESSONS")
      .input(
        z
          .object({ branchId: z.number().int().positive().optional() })
          .default({})
      )
      .query(({ input }) => db.listRooms(input.branchId)),
  }),
  courses: router({
    list: withPermission("VIEW_COURSES").query(async ({ ctx }) => {
      await requireFeature(ctx, "lessons");
      return db.listCourses();
    }),
    create: withPermission("MANAGE_COURSES")
      .input(
        z.object({
          name: z.string().trim().min(2).max(150),
          code: z.string().trim().max(80).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "lessons");
        const course = await db.createCourse({ ...input, active: true });
        await audit(
          ctx,
          "CREATE_COURSE",
          "course",
          course ? String(course.id) : undefined,
          input
        );
        return course;
      }),
  }),
  lessons: router({
    list: withAnyPermission("VIEW_LESSONS", "EDIT_LESSONS")
      .input(z.object({ date: date.optional() }).optional())
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "lessons");
        return db.listLessons(input?.date);
      }),
    create: withPermission("CREATE_LESSONS")
      .input(
        z.object({
          teacherId: z.number().int().positive(),
          courseId: z.number().int().positive(),
          lessonDate: date,
          recurrenceMode: z.enum(["specific", "weekly"]).default("specific"),
          recurrenceEndDate: date.optional(),
          recurrenceDayOfWeek: z.number().int().min(0).max(6).optional(),
          recurrenceDaysOfWeek: z
            .array(z.number().int().min(0).max(6))
            .min(1)
            .max(7)
            .optional(),
          startTime: time,
          endTime: time,
          gracePeriod: z.number().int().min(0).max(120).default(0),
          priceSnapshot: decimalValue.optional(),
          educationalStage: z.string().trim().min(2).max(50),
          grade: z.string().trim().min(2).max(100),
          educationSystem: z.string().trim().max(100).optional(),
          academicTrack: z.string().trim().max(100).optional(),
          section: z.string().trim().max(100).optional(),
          groupName: z.string().trim().max(120).optional(),
          maxStudents: z.number().int().positive().max(100000).optional(),
          branchId: z.number().int().positive().nullable().optional(),
          roomId: z.number().int().positive().nullable().optional(),
          status: z
            .enum(["scheduled", "in_progress", "completed", "cancelled"])
            .default("scheduled"),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "lessons", {
          branchId: input.branchId ?? undefined,
        });
        if (input.startTime >= input.endTime)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "وقت نهاية الحصة يجب أن يكون بعد وقت البداية",
          });
        await assertEmployeeBranchAccess(ctx, input.branchId);
        let recurrenceDates: string[];
        try {
          if (input.recurrenceMode === "weekly") {
            const recurrenceDays = input.recurrenceDaysOfWeek?.length
              ? Array.from(new Set(input.recurrenceDaysOfWeek))
              : input.recurrenceDayOfWeek !== undefined
                ? [input.recurrenceDayOfWeek]
                : [];
            if (!input.recurrenceEndDate || !recurrenceDays.length)
              throw new Error(
                "للحصة المتكررة يجب تحديد تاريخ النهاية ويومًا واحدًا على الأقل"
              );
            recurrenceDates = getWeeklyLessonDates(
              input.lessonDate,
              input.recurrenceEndDate,
              recurrenceDays
            );
            if (!recurrenceDates.length)
              throw new Error("لا يوجد يوم مطابق داخل فترة التكرار المحددة");
          } else {
            recurrenceDates = [input.lessonDate];
          }
        } catch (error) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              error instanceof Error ? error.message : "إعداد التكرار غير صحيح",
          });
        }
        if (input.roomId) {
          const room = await coreDb.getRoom(input.roomId);
          if (!room || (input.branchId && room.branchId !== input.branchId))
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "القاعة لا تتبع الفرع المحدد",
            });
        }
        await validateAcademicClassification({
          educationalStage: input.educationalStage,
          educationSystem: input.educationSystem,
          grade: input.grade,
          academicTrack: input.academicTrack,
          section: input.section,
        });
        const teacher = await db.getTeacher(input.teacherId);
        if (!teacher || teacher.accountStatus !== "active")
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "المدرس غير موجود أو غير نشط",
          });
        const {
          recurrenceMode: _recurrenceMode,
          recurrenceEndDate: _recurrenceEndDate,
          recurrenceDayOfWeek: _recurrenceDayOfWeek,
          recurrenceDaysOfWeek: _recurrenceDaysOfWeek,
          lessonDate: _lessonDate,
          ...lessonFields
        } = input;
        const lessonDates = recurrenceDates.map(
          value => new Date(`${value}T00:00:00.000Z`)
        );
        if (input.status === "scheduled") {
          for (const lessonDate of lessonDates) {
            const conflict = await db.findLessonConflict({
              teacherId: input.teacherId,
              roomId: input.roomId,
              lessonDate,
              startTime: input.startTime,
              endTime: input.endTime,
            });
            if (conflict)
              throw new TRPCError({
                code: "CONFLICT",
                message:
                  conflict.type === "room"
                    ? "القاعـة محجوزة في أحد تواريخ التكرار"
                    : "المدرس لديه حصة متداخلة في أحد تواريخ التكرار",
              });
          }
        }
        const createdLessons = [];
        for (const lessonDate of lessonDates) {
          const lesson = await db.createLesson({
            ...lessonFields,
            lessonDate,
            dayOfWeek: lessonDate.getUTCDay(),
            priceSnapshot:
              input.priceSnapshot ?? String(teacher.defaultLessonPrice || "0"),
          });
          if (lesson) createdLessons.push(lesson);
        }
        const lesson = createdLessons[0];
        if (!lesson)
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "تعذر إنشاء الحصة",
          });
        await audit(ctx, "CREATE_LESSON", "lesson", String(lesson.lesson.id), {
          teacherId: input.teacherId,
          courseId: input.courseId,
          lessonDate: input.lessonDate,
          recurrenceMode: input.recurrenceMode,
          recurrenceEndDate: input.recurrenceEndDate,
          recurrenceDayOfWeek: input.recurrenceDayOfWeek,
          createdCount: createdLessons.length,
        });
        return input.recurrenceMode === "specific"
          ? lesson
          : {
              ...lesson,
              createdLessons,
              createdCount: createdLessons.length,
              recurrence: {
                mode: input.recurrenceMode,
                startDate: input.lessonDate,
                endDate: input.recurrenceEndDate,
                dayOfWeek: input.recurrenceDayOfWeek,
              },
            };
      }),
    update: withPermission("EDIT_LESSONS")
      .input(
        z.object({
          id: z.number().int().positive(),
          status: z
            .enum(["scheduled", "in_progress", "completed", "cancelled"])
            .optional(),
          cancellationReason: z.string().trim().max(1000).optional(),
          startTime: time.optional(),
          endTime: time.optional(),
          gracePeriod: z.number().int().min(0).max(120).optional(),
          educationalStage: z.string().trim().min(2).max(50).optional(),
          grade: z.string().trim().min(2).max(100).optional(),
          educationSystem: z.string().trim().max(100).optional(),
          academicTrack: z.string().trim().max(100).optional(),
          section: z.string().trim().max(100).optional(),
          branchId: z.number().int().positive().nullable().optional(),
          roomId: z.number().int().positive().nullable().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "lessons", {
          branchId: input.branchId ?? undefined,
        });
        const { id, ...changes } = input;
        if (
          changes.startTime &&
          changes.endTime &&
          changes.startTime >= changes.endTime
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "وقت نهاية الحصة يجب أن يكون بعد وقت البداية",
          });
        const previous = await db.getLesson(id);
        if (!previous)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الحصة غير موجودة",
          });
        await assertEmployeeBranchAccess(
          ctx,
          changes.branchId ?? previous.lesson.branchId
        );
        await validateAcademicClassification({
          educationalStage: changes.educationalStage,
          educationSystem: changes.educationSystem,
          grade: changes.grade,
          academicTrack: changes.academicTrack,
          section: changes.section,
        });
        const month = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Africa/Cairo",
          year: "numeric",
          month: "2-digit",
        })
          .format(new Date())
          .slice(0, 7);
        const lesson =
          changes.status === "cancelled"
            ? await db.cancelLessonAndRestoreQuota(id, month, changes)
            : await db.updateLesson(id, changes);
        if (!lesson)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الحصة غير موجودة",
          });
        await audit(ctx, "UPDATE_LESSON", "lesson", String(id), {
          reason:
            changes.status === "cancelled"
              ? "LESSON_CANCELLED"
              : "ADMIN_UPDATE",
          old: previous?.lesson ?? null,
          new: changes,
        });
        return lesson;
      }),
    roster: withPermission("VIEW_LESSONS")
      .input(z.object({ lessonId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "lesson_roster");
        const lesson = await db.getLesson(input.lessonId);
        if (!lesson)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الحصة غير موجودة",
          });
        await assertEmployeeBranchAccess(ctx, lesson.lesson.branchId);
        return db.listLessonRoster(input.lessonId);
      }),
    eligibleStudents: withPermission("EDIT_LESSONS")
      .input(z.object({ lessonId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        await requireFeature(ctx, "lesson_enrollment");
        return coreDb.listEligibleStudentsForLesson(input.lessonId);
      }),
    addStudent: withPermission("EDIT_LESSONS")
      .input(
        z.object({
          lessonId: z.number().int().positive(),
          studentId: z.string().trim().min(1).max(50),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "lesson_enrollment");
        const selectedLesson = await db.getLesson(input.lessonId);
        if (!selectedLesson)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الحصة غير موجودة",
          });
        await assertEmployeeBranchAccess(ctx, selectedLesson.lesson.branchId);
        const student = await coreDb.getStudentByStudentId(input.studentId);
        if (!student)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الطالب غير موجود",
          });
        if (student.registrationStatus !== "active")
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "لا يمكن تسجيل طالب غير نشط",
          });
        const roster = await db.listLessonRoster(input.lessonId);
        if (
          selectedLesson.lesson.maxStudents &&
          roster.length >= selectedLesson.lesson.maxStudents &&
          !roster.some(row => row.student.studentId === input.studentId)
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "تم الوصول إلى السعة القصوى للحصة",
          });
        const result = await db.addStudentToLesson(
          input.lessonId,
          input.studentId
        );
        await audit(
          ctx,
          "LINK_STUDENT_LESSON",
          "lesson",
          String(input.lessonId),
          input
        );
        return result;
      }),
    addStudents: withPermission("EDIT_LESSONS")
      .input(
        z.object({
          lessonId: z.number().int().positive(),
          studentIds: z.array(z.string().trim().min(1).max(50)).min(1).max(100),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "lesson_enrollment");
        const selectedLesson = await db.getLesson(input.lessonId);
        if (!selectedLesson)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الحصة غير موجودة",
          });
        await assertEmployeeBranchAccess(ctx, selectedLesson.lesson.branchId);
        const studentIds = Array.from(new Set(input.studentIds));
        for (const studentId of studentIds) {
          const student = await coreDb.getStudentByStudentId(studentId);
          if (!student || student.registrationStatus !== "active")
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `الطالب ${studentId} غير موجود أو غير نشط`,
            });
        }
        const currentRoster = await db.listLessonRoster(input.lessonId);
        const existingIds = new Set(
          currentRoster.map(row => row.student.studentId)
        );
        const newStudentIds = studentIds.filter(
          studentId => !existingIds.has(studentId)
        );
        if (
          selectedLesson.lesson.maxStudents &&
          currentRoster.length + newStudentIds.length >
            selectedLesson.lesson.maxStudents
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `السعة القصوى للحصة ${selectedLesson.lesson.maxStudents} طالب`,
          });
        const roster = await db.addStudentsToLesson(
          input.lessonId,
          newStudentIds
        );
        await audit(
          ctx,
          "BULK_LINK_STUDENTS_LESSON",
          "lesson",
          String(input.lessonId),
          { studentIds: newStudentIds }
        );
        return roster;
      }),
    removeStudent: withPermission("EDIT_LESSONS")
      .input(
        z.object({
          lessonId: z.number().int().positive(),
          studentId: z.string().trim().min(1).max(50),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await requireFeature(ctx, "lesson_enrollment");
        const selectedLesson = await db.getLesson(input.lessonId);
        if (!selectedLesson)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "الحصة غير موجودة",
          });
        await assertEmployeeBranchAccess(ctx, selectedLesson.lesson.branchId);
        const result = await db.removeStudentFromLesson(
          input.lessonId,
          input.studentId
        );
        await audit(
          ctx,
          "UNLINK_STUDENT_LESSON",
          "lesson",
          String(input.lessonId),
          input
        );
        return result;
      }),
  }),
  quotas: router({
    get: withPermission("VIEW_QUOTAS")
      .input(
        z.object({
          teacherId: z.number().int().positive(),
          month: z.string().regex(/^\d{4}-\d{2}$/),
        })
      )
      .query(({ input }) => db.getTeacherQuota(input.teacherId, input.month)),
    set: withPermission("MANAGE_QUOTAS")
      .input(
        z.object({
          teacherId: z.number().int().positive(),
          month: z.string().regex(/^\d{4}-\d{2}$/),
          monthlyLimit: z.number().int().min(0).max(100000),
          extraLessons: z.number().int().min(0).max(100000),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const previous = await db.getTeacherQuota(input.teacherId, input.month);
        const quota = await db.upsertTeacherQuota({
          ...input,
          usedLessons: previous?.usedLessons ?? 0,
        });
        await audit(
          ctx,
          "UPDATE_TEACHER_QUOTA",
          "teacherQuota",
          `${input.teacherId}:${input.month}`,
          { reason: "ADMIN_UPDATE", old: previous, new: input }
        );
        return quota;
      }),
  }),
});
