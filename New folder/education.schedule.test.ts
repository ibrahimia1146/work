import { describe, expect, it } from "vitest";
import { getWeeklyLessonDates } from "../shared/eduHub";

describe("weekly lesson dates", () => {
  it("returns only the selected weekday inside the requested range", () => {
    expect(getWeeklyLessonDates("2026-08-23", "2026-09-05", 0)).toEqual([
      "2026-08-23",
      "2026-08-30",
    ]);
  });

  it("accepts a range that starts on the selected weekday", () => {
    expect(getWeeklyLessonDates("2026-08-24", "2026-08-24", 1)).toEqual([
      "2026-08-24",
    ]);
  });

  it("returns sessions for multiple selected weekdays without duplicates", () => {
    expect(
      getWeeklyLessonDates("2026-08-23", "2026-08-29", [0, 2, 2, 4])
    ).toEqual(["2026-08-23", "2026-08-25", "2026-08-27"]);
  });

  it("rejects an invalid range or weekday", () => {
    expect(() => getWeeklyLessonDates("2026-09-05", "2026-08-23", 0)).toThrow();
    expect(() => getWeeklyLessonDates("2026-08-23", "2026-09-05", 7)).toThrow();
  });

  it("does not allow more than one year of recurring sessions", () => {
    expect(() => getWeeklyLessonDates("2026-01-01", "2027-12-31", 4)).toThrow(
      "one year"
    );
  });
});
