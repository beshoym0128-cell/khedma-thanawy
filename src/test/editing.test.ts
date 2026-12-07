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
  assigned_grade: "1st",
  stage: "1st",
  sector: "sec_boys",
  isAdmin: role === "admin" || role === "developer",
  isSectorLead: role === "sector_lead",
  hasFullAccess: role === "admin" || role === "developer",
});

describe("Youth editing", () => {
  it("allows the coordinator to edit any youth", () => expect(canEditYouth(me("admin", "other"), youth)).toBe(true));
  it("supervisors no longer edit other groups; only the admin has global access", () => expect(canEditYouth({ ...me("supervisor", "other"), stage: "2nd" }, youth)).toBe(false));
  it("allows servants to edit their assigned youth", () => expect(canEditYouth(me("servant"), youth)).toBe(true));
  it("servants cannot edit another servant’s youth even in the same stage", () => expect(canEditYouth(me("servant", "other"), youth)).toBe(false));
  it("denies another stage and unassigned accounts", () => {
    expect(canEditYouth({ ...me("servant"), stage: "2nd" }, youth)).toBe(false);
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
  const form = { name: " اسم مستقل ", grade: "3rd", role: "supervisor" as const };
  it("own account name edits do not change email, role, or grade", () => {
    expect(staffUpdate(me("servant"), { id: "servant-1", role: "servant" }, form, true)).toEqual({
      _id: "servant-1",
      _full_name: "اسم مستقل",
    });
  });
  it("only the admin can submit another staff member's grade and role", () => {
    expect(() => staffUpdate(me("supervisor", "supervisor-1"), { id: "servant-1", role: "servant" }, form, false)).toThrow();
    expect(staffUpdate(me("admin", "admin-1"), { id: "servant-1", role: "servant" }, form, false)).toEqual({
      _id: "servant-1",
      _full_name: "اسم مستقل",
      _assigned_grade: "3rd",
      _role: "supervisor",
    });
  });
  it("coordinators can submit another staff role", () => {
    expect(staffUpdate(me("admin", "admin-1"), { id: "servant-1", role: "servant" }, form, false)._role).toBe("supervisor");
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