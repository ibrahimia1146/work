import { describe, expect, it, vi } from "vitest";
import { platformRouter } from "./platform";
import * as db from "./db";
import * as educationDb from "./educationDb";
import type { TrpcContext } from "./_core/context";
import * as heartbeat from "./_core/heartbeat";

type User = NonNullable<TrpcContext["user"]>;
function caller(role: User["role"]) {
  const ctx: TrpcContext = {
    user: {
      id: 7,
      openId: `${role}-test`,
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
  return platformRouter.createCaller(ctx);
}

describe("Platform Owner authorization", () => {
  it("allows the Platform Owner to list private features", async () => {
    vi.spyOn(db, "listPlatformFeatures").mockResolvedValue([]);
    await expect(caller("platform_owner").features.list()).resolves.toEqual([]);
    vi.restoreAllMocks();
  });

  it("allows the Platform Owner to read billing catalog data through platform services", async () => {
    vi.spyOn(educationDb, "listCourses").mockResolvedValue([
      { id: 1, name: "رياضيات", code: "MATH", active: true },
    ] as any);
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
      caller("platform_owner").billing.catalog.courses()
    ).resolves.toMatchObject([{ name: "رياضيات" }]);
    await expect(
      caller("platform_owner").billing.catalog.academicOptions({
        category: "stage",
      })
    ).resolves.toMatchObject([{ optionKey: "secondary" }]);
    vi.restoreAllMocks();
  });

  it("allows the Platform Owner to read billing and device operations", async () => {
    vi.spyOn(db, "getFinancialSummary").mockResolvedValue({
      completedPayments: 2,
      collectedAmount: "150",
      activeSubscriptions: 1,
    });
    vi.spyOn(db, "listRecentPayments").mockResolvedValue([]);
    vi.spyOn(db, "listAttendanceDevices").mockResolvedValue([]);
    vi.spyOn(heartbeat, "listHeartbeatJobs").mockResolvedValue({
      total: 0,
      actorUserId: "owner",
      jobs: [],
    });
    await expect(caller("platform_owner").billing.summary()).resolves.toEqual({
      completedPayments: 2,
      collectedAmount: "150",
      activeSubscriptions: 1,
    });
    await expect(
      caller("platform_owner").billing.payments({ limit: 10 })
    ).resolves.toEqual([]);
    await expect(caller("platform_owner").devices.list({})).resolves.toEqual(
      []
    );
    await expect(caller("platform_owner").system.jobs()).resolves.toEqual({
      total: 0,
      actorUserId: "owner",
      jobs: [],
    });
    vi.restoreAllMocks();
  });

  it("allows the Platform Owner to update feature visibility and enabled state", async () => {
    vi.spyOn(db, "updatePlatformFeature").mockResolvedValue({
      id: 1,
      featureKey: "students",
      name: "الطلاب",
      visibility: "everyone_permissions",
      enabled: true,
    } as any);
    const audit = vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    await expect(
      caller("platform_owner").features.update({
        id: 1,
        visibility: "everyone_permissions",
        enabled: true,
      })
    ).resolves.toMatchObject({
      enabled: true,
      visibility: "everyone_permissions",
    });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "UPDATE_PLATFORM_FEATURE" })
    );
    vi.restoreAllMocks();
  });

  it("rejects a sensitive feature disable with an incorrect account password", async () => {
    vi.stubEnv("PLATFORM_OWNER_CONFIRMATION_PASSWORD", "OwnerSecret-2026");
    vi.spyOn(db, "getPlatformFeature").mockResolvedValue({
      id: 22,
      featureKey: "platform_billing",
      name: "الباقات والفوترة",
      enabled: true,
    } as any);
    const update = vi.spyOn(db, "updatePlatformFeature");

    await expect(
      caller("platform_owner").features.update({
        id: 22,
        enabled: false,
        confirmationPassword: "wrong-password",
      })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "كلمة مرور حساب المالك غير صحيحة أو غير مهيأة",
    });
    expect(update).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("accepts the account password before disabling a sensitive feature", async () => {
    vi.stubEnv("PLATFORM_OWNER_CONFIRMATION_PASSWORD", "OwnerSecret-2026");
    vi.spyOn(db, "getPlatformFeature").mockResolvedValue({
      id: 22,
      featureKey: "platform_billing",
      name: "الباقات والفوترة",
      enabled: true,
    } as any);
    vi.spyOn(db, "updatePlatformFeature").mockResolvedValue({
      id: 22,
      featureKey: "platform_billing",
      name: "الباقات والفوترة",
      enabled: false,
    } as any);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);

    await expect(
      caller("platform_owner").features.update({
        id: 22,
        enabled: false,
        confirmationPassword: "OwnerSecret-2026",
      })
    ).resolves.toMatchObject({ enabled: false });
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("rejects a regular admin before reading private features", async () => {
    const list = vi.spyOn(db, "listPlatformFeatures");
    await expect(caller("admin").features.list()).rejects.toThrow();
    expect(list).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("rejects regular admins from billing, devices, and job status", async () => {
    const summary = vi.spyOn(db, "getFinancialSummary");
    await expect(caller("admin").billing.summary()).rejects.toThrow();
    await expect(caller("admin").devices.list({})).rejects.toThrow();
    await expect(caller("admin").system.jobs()).rejects.toThrow();
    expect(summary).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

it("lists dynamic offers with their teacher tiers for the Platform Owner", async () => {
  vi.spyOn(db, "listOffers").mockResolvedValue([
    {
      id: 12,
      name: "عرض الصيف",
      code: "SUMMER",
      offerType: "teacher_tier",
      targetType: "all",
      targetId: null,
      percentage: null,
      fixedAmount: null,
      lessonLimit: null,
      validFrom: null,
      validUntil: null,
      priority: 5,
      maxUses: 100,
      usedCount: 2,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ] as any);
  vi.spyOn(db, "listOfferTiers").mockResolvedValue([
    {
      id: 1,
      offerId: 12,
      minTeachers: 5,
      maxTeachers: null,
      discountType: "percentage",
      value: "15",
    },
  ] as any);
  await expect(
    caller("platform_owner").billing.offers.list()
  ).resolves.toMatchObject([
    { offer: { code: "SUMMER" }, tiers: [{ minTeachers: 5, value: "15" }] },
  ]);
  vi.restoreAllMocks();
});

it("creates a dynamic offer and records only non-sensitive configuration in audit", async () => {
  vi.spyOn(db, "createOffer").mockResolvedValue({
    offer: {
      id: 13,
      code: "TIERED",
      name: "عرض المدرسين",
      offerType: "teacher_tier",
    } as any,
    tiers: [],
  });
  const audit = vi
    .spyOn(db, "createPlatformAuditLog")
    .mockResolvedValue(undefined);
  await expect(
    caller("platform_owner").billing.offers.create({
      name: "عرض المدرسين",
      code: "TIERED",
      offerType: "teacher_tier",
      tiers: [
        {
          minTeachers: 3,
          maxTeachers: null,
          discountType: "percentage",
          value: "10",
        },
      ],
    })
  ).resolves.toMatchObject({ offer: { id: 13 } });
  expect(audit).toHaveBeenCalledWith(
    expect.objectContaining({ action: "CREATE_OFFER", entityType: "offer" })
  );
  vi.restoreAllMocks();
});

it("rejects invalid percentage offers before persistence", async () => {
  const create = vi.spyOn(db, "createOffer");
  await expect(
    caller("platform_owner").billing.offers.create({
      name: "عرض",
      code: "OVER",
      offerType: "percentage",
      percentage: "101",
      tiers: [],
    })
  ).rejects.toThrow("100%");
  expect(create).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

it("rejects regular admins from dynamic offer management", async () => {
  const list = vi.spyOn(db, "listOffers");
  await expect(caller("admin").billing.offers.list()).rejects.toThrow();
  expect(list).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});
