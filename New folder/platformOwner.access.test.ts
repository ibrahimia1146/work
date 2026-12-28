import { describe, expect, it } from "vitest";
import { canLoadPlatformData } from "../shared/platformAccess";

describe("Platform Owner data loading guard", () => {
  it("does not enable platform queries while authentication has no user", () => {
    expect(canLoadPlatformData(null, false)).toBe(false);
    expect(canLoadPlatformData(undefined, false)).toBe(false);
  });

  it("keeps platform queries disabled while auth is loading", () => {
    expect(canLoadPlatformData({ role: "platform_owner" }, true)).toBe(false);
  });

  it("enables platform queries only for the server-derived platform owner role", () => {
    expect(canLoadPlatformData({ role: "platform_owner" }, false)).toBe(true);
    expect(canLoadPlatformData({ role: "admin" }, false)).toBe(false);
    expect(canLoadPlatformData({ role: "user" }, false)).toBe(false);
  });
});
