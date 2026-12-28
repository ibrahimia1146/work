import { TRPCError } from "@trpc/server";
import type { TrpcContext } from "./_core/context";
import * as db from "./db";

export type FeatureScope = { organizationId?: number; branchId?: number };

export async function requireFeature(
  ctx: TrpcContext,
  featureKey: string,
  scope: FeatureScope = {}
) {
  if (!ctx.user)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    });
  if (ctx.user.role === "platform_owner") return;

  let organizationId = scope.organizationId;
  if (organizationId == null && scope.branchId != null) {
    organizationId =
      (await db.getOrganizationIdByBranchId(scope.branchId)) ?? undefined;
  }

  const enabled =
    organizationId != null
      ? await db.isPlatformFeatureEnabled(featureKey, organizationId)
      : await isFeatureEnabledForUser(ctx.user.id, featureKey);
  if (!enabled) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `FEATURE_NOT_ENABLED: الميزة غير مفعلة لهذه المؤسسة: ${featureKey}`,
    });
  }
}

export async function isFeatureEnabledForUser(
  userId: number,
  featureKey: string
) {
  const organizationIds = await db.listOrganizationIdsForUser(userId);
  if (!organizationIds.length) return db.isPlatformFeatureEnabled(featureKey);
  const statuses = await Promise.all(
    organizationIds.map(organizationId =>
      db.isPlatformFeatureEnabled(featureKey, organizationId)
    )
  );
  return statuses.every(Boolean);
}

export async function getFeatureEntitlementsForUser(userId: number) {
  const organizationIds = await db.listOrganizationIdsForUser(userId);
  if (!organizationIds.length) return db.getEffectivePlatformFeatures();
  const perOrganization = await Promise.all(
    organizationIds.map(organizationId =>
      db.getEffectivePlatformFeatures(organizationId)
    )
  );
  const enabledByKey = new Map<string, number>();
  for (const features of perOrganization) {
    for (const feature of features)
      enabledByKey.set(
        feature.featureKey,
        (enabledByKey.get(feature.featureKey) ?? 0) + 1
      );
  }
  return (
    perOrganization[0]?.filter(
      feature => enabledByKey.get(feature.featureKey) === organizationIds.length
    ) ?? []
  );
}
