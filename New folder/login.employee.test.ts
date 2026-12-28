import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import * as db from "./db";
import { hashPassword } from "./management";
import { sdk } from "./_core/sdk";
import { getEmployeeLandingPath } from "./routers";
import type { TrpcContext } from "./_core/context";

const employee = {
  id: 12,
  username: "teacher.admin",
  role: "manager",
  passwordHash: hashPassword("CorrectPass1"),
  status: "active",
  lockedUntil: null,
  failedLoginAttempts: 0,
  sessionVersion: 2,
  mustChangePassword: true,
  permissions: JSON.stringify(["VIEW_TEACHERS"]),
} as any;
const user = {
  id: 44,
  openId: "employee:teacher.admin",
  name: "مدير المدرسين",
  accountStatus: "active",
} as any;

function caller(contextUser: TrpcContext["user"] = null) {
  const ctx: TrpcContext = {
    user: contextUser,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {
      cookie: vi.fn(),
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
  return appRouter.createCaller(ctx);
}

afterEach(() => vi.restoreAllMocks());

describe("employee username/password login", () => {
  it("authenticates by username and returns the forced-password-change state", async () => {
    vi.spyOn(db, "getEmployeeByUsername").mockResolvedValue(employee);
    vi.spyOn(db, "getUserByOpenId").mockResolvedValue(user);
    vi.spyOn(db, "updateEmployeeLoginState").mockResolvedValue(undefined);
    vi.spyOn(db, "upsertUser").mockResolvedValue(user);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createLoginHistory").mockResolvedValue(undefined);
    vi.spyOn(db, "createActiveEmployeeSession").mockResolvedValue(undefined);
    vi.spyOn(sdk, "createSessionToken").mockResolvedValue(
      "employee-session-token"
    );
    await expect(
      caller().auth.loginEmployee({
        username: "teacher.admin",
        password: "CorrectPass1",
      })
    ).resolves.toMatchObject({
      success: true,
      mustChangePassword: true,
      user: { role: "manager", permissions: ["VIEW_TEACHERS"] },
    });
    expect(db.getUserByOpenId).toHaveBeenCalledWith("employee:teacher.admin");
  });

  it("authenticates a local users account without OAuth", async () => {
    const localUser = {
      id: 1,
      openId: "local:platform.owner",
      username: "platform.owner",
      passwordHash: hashPassword("OwnerPass1!"),
      name: "مالك المنصة",
      role: "platform_owner",
      accountStatus: "active",
    } as any;
    vi.spyOn(db, "getEmployeeByUsername").mockResolvedValue(undefined);
    vi.spyOn(db, "getUserByUsername").mockResolvedValue(localUser);
    vi.spyOn(db, "listOrganizationIdsForUser").mockResolvedValue([]);
    vi.spyOn(db, "getEffectivePlatformFeatures").mockResolvedValue([]);
    vi.spyOn(sdk, "createSessionToken").mockResolvedValue(
      "local-session-token"
    );

    await expect(
      caller().auth.loginEmployee({
        username: "platform.owner",
        password: "OwnerPass1!",
      })
    ).resolves.toMatchObject({
      success: true,
      redirectPath: "/platform",
      user: { role: "platform_owner", permissions: ["*"] },
    });
  });

  it("supports the local openId used by provisioned employee accounts", async () => {
    const localUser = { ...user, openId: "local:teacher.admin" };
    vi.spyOn(db, "getEmployeeByUsername").mockResolvedValue(employee);
    vi.spyOn(db, "getUserByOpenId").mockImplementation(
      async (openId: string) =>
        openId === "employee:teacher.admin" ? undefined : localUser
    );
    vi.spyOn(db, "updateEmployeeLoginState").mockResolvedValue(undefined);
    vi.spyOn(db, "upsertUser").mockResolvedValue(localUser);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createLoginHistory").mockResolvedValue(undefined);
    vi.spyOn(db, "createActiveEmployeeSession").mockResolvedValue(undefined);
    vi.spyOn(sdk, "createSessionToken").mockResolvedValue(
      "employee-session-token"
    );
    await expect(
      caller().auth.loginEmployee({
        username: "teacher.admin",
        password: "CorrectPass1",
      })
    ).resolves.toMatchObject({ success: true, mustChangePassword: true });
    expect(db.getUserByOpenId).toHaveBeenNthCalledWith(
      1,
      "employee:teacher.admin"
    );
    expect(db.getUserByOpenId).toHaveBeenNthCalledWith(
      2,
      "local:teacher.admin"
    );
  });

  it("routes supported employee roles from the server-derived role", () => {
    expect(getEmployeeLandingPath("scanner")).toBe("/scanner");
    expect(getEmployeeLandingPath("attendance")).toBe("/scan");
    expect(getEmployeeLandingPath("reports")).toBe("/attendance/reports");
    expect(getEmployeeLandingPath("teacher")).toBe("/teacher");
    expect(getEmployeeLandingPath("student")).toBe("/student");
    expect(getEmployeeLandingPath("manager")).toBe("/dashboard");
    expect(getEmployeeLandingPath("super_admin")).toBe("/admin");
    expect(getEmployeeLandingPath("staff")).toBe("/employee");
    expect(getEmployeeLandingPath("platform_owner")).toBe("/platform");
  });

  it("returns the server-derived landing path and enabled features", async () => {
    const activeEmployee = {
      ...employee,
      role: "attendance",
      mustChangePassword: false,
    };
    vi.spyOn(db, "getEmployeeByUsername").mockResolvedValue(activeEmployee);
    vi.spyOn(db, "getUserByOpenId").mockResolvedValue(user);
    vi.spyOn(db, "updateEmployeeLoginState").mockResolvedValue(undefined);
    vi.spyOn(db, "upsertUser").mockResolvedValue(user);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createLoginHistory").mockResolvedValue(undefined);
    vi.spyOn(db, "createActiveEmployeeSession").mockResolvedValue(undefined);
    vi.spyOn(db, "listOrganizationIdsForUser").mockResolvedValue([]);
    vi.spyOn(db, "getEffectivePlatformFeatures").mockResolvedValue([
      { featureKey: "attendance", enabled: true },
    ] as any);
    vi.spyOn(sdk, "createSessionToken").mockResolvedValue(
      "employee-session-token"
    );
    await expect(
      caller().auth.loginEmployee({
        username: "teacher.admin",
        password: "CorrectPass1",
      })
    ).resolves.toMatchObject({
      redirectPath: "/scan",
      user: { role: "attendance", featureKeys: ["attendance"] },
    });
  });

  it("does not automatically unlock a locked account", async () => {
    const lockedEmployee = {
      ...employee,
      status: "locked",
      mustChangePassword: false,
    };
    vi.spyOn(db, "getEmployeeByUsername").mockResolvedValue(lockedEmployee);
    const update = vi
      .spyOn(db, "updateEmployeeLoginState")
      .mockResolvedValue(undefined);
    await expect(
      caller().auth.loginEmployee({
        username: "teacher.admin",
        password: "CorrectPass1",
      })
    ).rejects.toThrow("بيانات الدخول غير صحيحة أو الحساب غير متاح");
    expect(update).not.toHaveBeenCalled();
  });

  it("uses a generic error and persists the fifth failed attempt as a lockout", async () => {
    const lockedEmployee = {
      ...employee,
      failedLoginAttempts: 4,
      mustChangePassword: false,
    };
    vi.spyOn(db, "getEmployeeByUsername").mockResolvedValue(lockedEmployee);
    vi.spyOn(db, "getUserByOpenId").mockResolvedValue(user);
    const update = vi
      .spyOn(db, "updateEmployeeLoginState")
      .mockResolvedValue(undefined);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    vi.spyOn(db, "createLoginHistory").mockResolvedValue(undefined);
    await expect(
      caller().auth.loginEmployee({
        username: "teacher.admin",
        password: "WrongPass1",
      })
    ).rejects.toThrow("بيانات الدخول غير صحيحة أو الحساب غير متاح");
    expect(update).toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        status: "locked",
        failedLoginAttempts: 0,
        lockedUntil: expect.any(Date),
      })
    );
  });
});

it("changes the employee password and clears the forced-change state", async () => {
  const newPassword = "NewStrong1!";
  vi.spyOn(db, "getEmployeeByUserId").mockResolvedValue(employee);
  vi.spyOn(db, "updateEmployeeLoginState").mockResolvedValue(undefined);
  const updateEmployee = vi.spyOn(db, "updateEmployee").mockResolvedValue({
    ...employee,
    passwordHash: hashPassword(newPassword),
    mustChangePassword: false,
  } as any);
  vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
  vi.spyOn(sdk, "createSessionToken").mockResolvedValue(
    "changed-session-token"
  );

  await expect(
    caller(user).auth.changeEmployeePassword({
      currentPassword: "CorrectPass1",
      newPassword,
    })
  ).resolves.toMatchObject({
    success: true,
    redirectPath: "/dashboard",
  });
  expect(updateEmployee).toHaveBeenCalledWith(
    employee.id,
    expect.objectContaining({ passwordHash: expect.any(String) })
  );
  expect(JSON.stringify(updateEmployee.mock.calls)).not.toContain(newPassword);
});

describe("platform owner password change", () => {
  const platformOwner = {
    id: 1,
    openId: "local:platform.owner",
    username: "platform.owner",
    name: "مالك المنصة",
    role: "platform_owner",
    accountStatus: "active",
    passwordHash: hashPassword("OwnerPass1!"),
  } as any;

  it("changes the local password and rotates the current session", async () => {
    const setCredentials = vi
      .spyOn(db, "setUserCredentials")
      .mockResolvedValue(undefined);
    vi.spyOn(db, "createAuditLog").mockResolvedValue(undefined);
    vi.spyOn(sdk, "createSessionToken").mockResolvedValue(
      "rotated-owner-session"
    );

    await expect(
      caller(platformOwner).auth.changePlatformOwnerPassword({
        currentPassword: "OwnerPass1!",
        newPassword: "NewOwnerPass1!",
      })
    ).resolves.toEqual({ success: true });

    expect(setCredentials).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ passwordHash: expect.any(String) })
    );
    expect(JSON.stringify(setCredentials.mock.calls)).not.toContain(
      "NewOwnerPass1!"
    );
    expect(sdk.createSessionToken).toHaveBeenCalledWith(
      "local:platform.owner",
      expect.objectContaining({ expiresInMs: 8 * 60 * 60 * 1000 })
    );
  });

  it("rejects an incorrect current password without changing credentials", async () => {
    const setCredentials = vi
      .spyOn(db, "setUserCredentials")
      .mockResolvedValue(undefined);

    await expect(
      caller(platformOwner).auth.changePlatformOwnerPassword({
        currentPassword: "WrongOwnerPass1!",
        newPassword: "NewOwnerPass1!",
      })
    ).rejects.toThrow("كلمة المرور الحالية غير صحيحة");
    expect(setCredentials).not.toHaveBeenCalled();
  });
});
