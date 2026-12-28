import { describe, expect, it, vi } from "vitest";
import { verifyPlatformOwnerConfirmationPassword } from "./platform";
import { generateTemporaryPassword } from "./management";
import {
  EMPLOYEE_PASSWORD_ERROR,
  isValidEmployeePassword,
} from "../shared/validation";

describe("platform owner password confirmation", () => {
  it("accepts the configured confirmation password without exposing the secret", () => {
    vi.stubEnv("PLATFORM_OWNER_CONFIRMATION_PASSWORD", "OwnerSecret-2026");

    expect(verifyPlatformOwnerConfirmationPassword("OwnerSecret-2026")).toBe(
      true
    );
    expect(verifyPlatformOwnerConfirmationPassword("wrong-password")).toBe(
      false
    );
    expect(
      verifyPlatformOwnerConfirmationPassword("OwnerSecret-2026")
    ).not.toContain("OwnerSecret");

    vi.unstubAllEnvs();
  });
});

describe("employee password policy", () => {
  it("requires a strong password and generates a compliant temporary password", () => {
    expect(isValidEmployeePassword("Weakpass1")).toBe(false);
    expect(isValidEmployeePassword("StrongPass1!")).toBe(true);
    expect(EMPLOYEE_PASSWORD_ERROR).toContain("رمز خاص");
    const temporaryPassword = generateTemporaryPassword();
    expect(temporaryPassword).toHaveLength(16);
    expect(isValidEmployeePassword(temporaryPassword)).toBe(true);
  });
});
