import { describe, expect, it } from "vitest";
import { canEditYouth, youthForm, youthUpdate, staffUpdate, findDuplicateYouthName } from "@/lib/editing";
import type { Me, YouthRow } from "@/lib/queries";

const youth: YouthRow = {
  id: "youth-1",
  full_name: "مينا",
  phone: "010",
  parent_phone: "011",
  grade: "1st",
  sector: "sec_boys",
  servant_id: "servant-1",
  qr_code_value: "existing-qr",
  notes: "ملاحظة",
  birth_date: "2009-12-01",
  created_at: "2026-01-01",
  servant: { full_name: "الخادم" },
};

const me = (role: Me["role"], id = "servant-1"): Me => ({
  id,
  role,
  full_name: "خادم",
  email: null,
  phone: null,
  assigned_grade: role === "servant" ? "1st" : "all",
  stage: role === "servant" ? "1st" : null,
  sector: "sec_boys",
  isAdmin: role === "admin" || role === "sector_lead" || role === "developer",
  isSectorLead: role === "sector_lead",
  hasFullAccess: role === "sector_lead" || role === "developer",
});

describe("Youth editing", () => {
  it("allows developer and sector_lead to edit any youth", () => {
    expect(canEditYouth(me("developer", "other"), youth)).toBe(true);
    expect(canEditYouth(me("sector_lead", "other"), { ...youth, sector: "prep_girls" })).toBe(true);
  });
  it("allows admin to edit youth in their service but not outside it", () => {
    expect(canEditYouth(me("admin", "other"), youth)).toBe(true);
    expect(canEditYouth(me("admin", "other"), { ...youth, sector: "prep_boys" })).toBe(false);
  });
  it("allows servants to edit their assigned youth", () => expect(canEditYouth(me("servant"), youth)).toBe(true));
  it("servants cannot edit another servant’s youth even in the same stage and sector", () => expect(canEditYouth(me("servant", "other"), youth)).toBe(false));
  it("denies another stage, another sector, and unassigned accounts", () => {
    expect(canEditYouth({ ...me("servant"), stage: "2nd" }, youth)).toBe(false);
    expect(canEditYouth({ ...me("servant"), sector: "prep_boys" }, youth)).toBe(false);
    expect(canEditYouth({ ...me("servant"), stage: null }, youth)).toBe(false);
  });
  it("denies signed-out editing", () => expect(canEditYouth(null, youth)).toBe(false));
  it("prefills all existing editable values", () =>
    expect(youthForm(youth)).toEqual({
      full_name: "مينا",
      phone: "010",
      parent_phone: "011",
      grade: "1st",
      sector: "sec_boys",
      servant_id: "servant-1",
      notes: "ملاحظة",
      birth_date: "2009-12-01",
      national_id: "",
      confession_father: "",
      address: "",
      photo_path: "",
    }));
  it("updates all requested fields without QR or identity changes", () => {
    const update = youthUpdate(
      {
        full_name: " مينا عادل ",
        phone: "012",
        parent_phone: "013",
        grade: "3rd",
        sector: "sec_boys",
        servant_id: "servant-2",
        notes: "جديد",
        birth_date: "2008-11-30",
      },
      youth,
      true,
    );
    expect(update).toEqual({
      full_name: "مينا عادل",
      phone: "012",
      parent_phone: "013",
      grade: "3rd",
      sector: "sec_boys",
      servant_id: "servant-2",
      notes: "جديد",
      birth_date: "2008-11-30",
      national_id: null,
      confession_father: null,
      address: null,
      photo_path: null,
    });
    expect(update).not.toHaveProperty("qr_code_value");
    expect(update).not.toHaveProperty("id");
    expect(update).not.toHaveProperty("created_at");
  });
  it("prevents servant reassignment from an edited form", () =>
    expect(youthUpdate({ ...youthForm(youth), servant_id: "other" }, youth, false).servant_id).toBe("servant-1"));
});

describe("Staff editing payloads", () => {
  const form = { name: " اسم مستقل ", grade: "3rd", role: "admin" as const };
  it("own account name edits do not change email, role, or grade", () => {
    expect(staffUpdate(me("servant"), { id: "servant-1", role: "servant" }, form, true)).toEqual({
      _id: "servant-1",
      _full_name: "اسم مستقل",
    });
  });
  it("admins and sector_leads can submit staff grade and role within their rank", () => {
    // أمين الخدمة يعدّل الخادم العادي بس، ومايقدرش يرقّيه لأمين خدمة
    expect(
      staffUpdate(me("admin", "admin-1"), { id: "servant-1", role: "servant" }, { ...form, role: "servant" }, false),
    ).toEqual({
      _id: "servant-1",
      _full_name: "اسم مستقل",
      _assigned_grade: "3rd",
    });
    expect(() => staffUpdate(me("admin", "admin-1"), { id: "servant-1", role: "servant" }, form, false)).toThrow();
    expect(() => staffUpdate(me("admin", "admin-1"), { id: "lead-1", role: "sector_lead" }, form, false)).toThrow();
    expect(() =>
      staffUpdate(me("admin", "admin-1"), { id: "servant-1", role: "servant" }, { ...form, role: "sector_lead" }, false),
    ).toThrow();
    expect(
      staffUpdate(me("sector_lead", "lead-1"), { id: "servant-1", role: "servant" }, form, false),
    ).toEqual({
      _id: "servant-1",
      _full_name: "اسم مستقل",
      _assigned_grade: "3rd",
      _role: "admin",
    });
  });
  it("servants cannot submit edits for another staff member", () => {
    expect(() => staffUpdate(me("servant"), { id: "other", role: "servant" }, form, false)).toThrow();
  });
  it("staff management excludes own-role changes", () => {
    expect(staffUpdate(me("admin"), { id: "servant-1", role: "admin" }, form, false)).not.toHaveProperty("_role");
  });
});

describe("unique youth names per stage", () => {
  it("rejects the same name in one stage including spacing and diacritics", () => {
    expect(
      findDuplicateYouthName([
        { full_name: "مينا عادل", grade: "1st" },
        { full_name: " مِينَا  عادل ", grade: "1st" },
      ]),
    ).toBe(" مِينَا  عادل ");
  });
  it("allows the same name in distinct stages", () => {
    expect(
      findDuplicateYouthName([
        { full_name: "مينا عادل", grade: "1st" },
        { full_name: "مينا عادل", grade: "2nd" },
      ]),
    ).toBeNull();
  });
});