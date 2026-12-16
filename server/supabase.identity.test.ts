import { describe, expect, it } from "vitest";
import { buildSupabaseUserUpsertRow, normalizeSupabaseUserId } from "./db";

describe("Supabase identity normalization", () => {
  it("removes the local openId prefix before storage and lookup", () => {
    expect(normalizeSupabaseUserId("supabase:2a4c-user-id")).toBe("2a4c-user-id");
    expect(normalizeSupabaseUserId("2a4c-user-id")).toBe("2a4c-user-id");
  });

  it("omits role on upsert when unspecified so existing admin/organizer/sponsor roles are preserved", () => {
    const row = buildSupabaseUserUpsertRow({ openId: "supabase:abc-123", name: "Circuit Admin", email: "admin@demo.menoarena.gg" }, "");
    expect(row).not.toHaveProperty("role");
    expect(row.supabase_user_id).toBe("abc-123");

    const explicit = buildSupabaseUserUpsertRow({ openId: "supabase:abc-123", role: "organizer" }, "");
    expect(explicit.role).toBe("organizer");

    const owner = buildSupabaseUserUpsertRow({ openId: "supabase:owner-1" }, "supabase:owner-1");
    expect(owner.role).toBe("admin");
  });
});
