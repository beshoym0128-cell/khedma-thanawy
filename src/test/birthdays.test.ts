import { describe, it, expect } from "vitest";
import { birthdayWhen, daysUntilBirthday } from "@/lib/birthdays";

describe("birthdays", () => {
  it("today", () => expect(birthdayWhen("2009-03-10", new Date(2026, 2, 10))).toBe("today"));
  it("tomorrow", () => expect(birthdayWhen("2009-03-11", new Date(2026, 2, 10))).toBe("tomorrow"));
  it("wraps year: Jan 1 is tomorrow on Dec 31", () => expect(birthdayWhen("2008-01-01", new Date(2026, 11, 31))).toBe("tomorrow"));
  it("passed birthday is next year", () => expect(daysUntilBirthday("2008-03-09", new Date(2026, 2, 10))).toBe(364));
  it("two days away is not a reminder", () => expect(birthdayWhen("2009-03-12", new Date(2026, 2, 10))).toBeNull());
});
