import { describe, expect, it } from "vitest";
import { isValidEmployeeUsername, normalizeEmployeeUsername } from "../shared/validation";

describe("employee username validation", () => {
  it("trims and accepts the supported safe username format", () => {
    expect(normalizeEmployeeUsername("  reception_01  ")).toBe("reception_01");
    expect(isValidEmployeeUsername("reception_01")).toBe(true);
    expect(isValidEmployeeUsername("manager.admin-2")).toBe(true);
  });

  it("rejects empty, Arabic, spaced, or symbol-injected usernames", () => {
    expect(isValidEmployeeUsername("")).toBe(false);
    expect(isValidEmployeeUsername("موظف")).toBe(false);
    expect(isValidEmployeeUsername("front desk")).toBe(false);
    expect(isValidEmployeeUsername("user@center")).toBe(false);
  });
});
