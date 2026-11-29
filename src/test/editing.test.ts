import { describe, expect, it } from "vitest";
import { canEditYouth, youthForm, youthUpdate } from "@/lib/editing";
import type { Me, YouthRow } from "@/lib/queries";

const youth: YouthRow = { id: "youth-1", full_name: "مينا", phone: "010", parent_phone: "011", grade: "1st", servant_id: "servant-1", qr_code_value: "existing-qr", notes: "ملاحظة", birth_date: "2009-12-01", created_at: "2026-01-01", servant: { full_name: "الخادم" } };
const me = (role: Me["role"], id = "servant-1"): Me => ({ id, role, full_name: "خادم", email: null, phone: null, assigned_grade: "1st", isAdmin: role === "admin", hasFullAccess: role !== "servant" });

describe("Youth editing", () => {
  it("allows the coordinator to edit any youth", () => expect(canEditYouth(me("admin", "other"), youth)).toBe(true));
  it("allows supervisors to edit any youth", () => expect(canEditYouth(me("supervisor", "other"), youth)).toBe(true));
  it("allows servants to edit their assigned youth", () => expect(canEditYouth(me("servant"), youth)).toBe(true));
  it("denies servants access to another group", () => expect(canEditYouth(me("servant", "other"), youth)).toBe(false));
  it("denies signed-out editing", () => expect(canEditYouth(null, youth)).toBe(false));
  it("prefills all existing editable values", () => expect(youthForm(youth)).toEqual({ full_name: "مينا", phone: "010", parent_phone: "011", grade: "1st", servant_id: "servant-1", notes: "ملاحظة", birth_date: "2009-12-01" }));
  it("updates all requested fields without QR or identity changes", () => {
    const update = youthUpdate({ full_name: " مينا عادل ", phone: "012", parent_phone: "013", grade: "3rd", servant_id: "servant-2", notes: "جديد", birth_date: "2008-11-30" }, youth, true);
    expect(update).toEqual({ full_name: "مينا عادل", phone: "012", parent_phone: "013", grade: "3rd", servant_id: "servant-2", notes: "جديد", birth_date: "2008-11-30" });
    expect(update).not.toHaveProperty("qr_code_value"); expect(update).not.toHaveProperty("id"); expect(update).not.toHaveProperty("created_at");
  });
  it("prevents servant reassignment from an edited form", () => expect(youthUpdate({ ...youthForm(youth), servant_id: "other" }, youth, false).servant_id).toBe("servant-1"));
});