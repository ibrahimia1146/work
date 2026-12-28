import { describe, expect, it } from "vitest";
import { classifyScanOutcome, scanOutcomeLabels, scanStatusLabel } from "./scanFeedback";

describe("scan feedback contract", () => {
  it("classifies backend outcomes without trusting the frontend", () => {
    expect(classifyScanOutcome("success")).toBe("success");
    expect(classifyScanOutcome("already_registered")).toBe("duplicate");
    expect(classifyScanOutcome("rejected")).toBe("error");
    expect(classifyScanOutcome("error")).toBe("error");
  });

  it("provides distinct Arabic guidance for the visible states", () => {
    expect(scanOutcomeLabels.success.title).not.toBe(scanOutcomeLabels.error.title);
    expect(scanOutcomeLabels.duplicate.guidance).toContain("سجل");
    expect(scanStatusLabel("late")).toBe("متأخر");
    expect(scanStatusLabel("present")).toBe("حاضر");
  });
});
