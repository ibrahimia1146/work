import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  getOrganizationIdByBranchId: vi.fn(),
  isPlatformFeatureEnabled: vi.fn(),
  listOrganizationIdsForUser: vi.fn(),
  getEffectivePlatformFeatures: vi.fn(),
}));
vi.mock("./db", () => mocks);

import { getFeatureEntitlementsForUser, requireFeature } from "./featureGate";

type User = NonNullable<TrpcContext["user"]>;
const context = (role: User["role"], id = 7) =>
  ({
    user: {
      id,
      role,
      openId: "test",
      name: "Test",
      email: null,
      loginMethod: "test",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {},
    res: {},
  }) as TrpcContext;

describe("platform feature gate", () => {
  it("allows the platform owner without a tenant entitlement", async () => {
    mocks.isPlatformFeatureEnabled.mockResolvedValue(false);
    await expect(
      requireFeature(context("platform_owner"), "attendance")
    ).resolves.toBeUndefined();
    expect(mocks.isPlatformFeatureEnabled).not.toHaveBeenCalled();
  });

  it("resolves a branch to its organization and allows an enabled feature", async () => {
    mocks.getOrganizationIdByBranchId.mockResolvedValue(12);
    mocks.isPlatformFeatureEnabled.mockResolvedValue(true);
    await expect(
      requireFeature(context("user"), "attendance", { branchId: 4 })
    ).resolves.toBeUndefined();
    expect(mocks.isPlatformFeatureEnabled).toHaveBeenCalledWith(
      "attendance",
      12
    );
  });

  it("returns a forbidden error when the organization entitlement is disabled", async () => {
    mocks.getOrganizationIdByBranchId.mockResolvedValue(12);
    mocks.isPlatformFeatureEnabled.mockResolvedValue(false);
    await expect(
      requireFeature(context("user"), "students", { branchId: 4 })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: expect.stringContaining("FEATURE_NOT_ENABLED"),
    });
  });

  it("requires a feature to be active for every organization assigned to a user", async () => {
    mocks.listOrganizationIdsForUser.mockResolvedValue([12, 13]);
    mocks.isPlatformFeatureEnabled
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    await expect(
      requireFeature(context("user"), "teachers")
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: expect.stringContaining("FEATURE_NOT_ENABLED"),
    });
  });

  it("returns only feature keys enabled in every assigned organization", async () => {
    mocks.listOrganizationIdsForUser.mockResolvedValue([12, 13]);
    mocks.getEffectivePlatformFeatures
      .mockResolvedValueOnce([
        { featureKey: "students" },
        { featureKey: "attendance" },
      ])
      .mockResolvedValueOnce([{ featureKey: "students" }]);
    await expect(getFeatureEntitlementsForUser(7)).resolves.toEqual([
      { featureKey: "students" },
    ]);
  });
});
