import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOT_CONFIGURED } from "@/lib/action-result";
import { requireAdmin, requireAnyAdmin } from "./require-admin";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
import { createClient } from "@/lib/supabase/server";

interface AdminRow {
  id: string;
  auth_user_id: string;
  role: string;
  active: boolean;
}

interface FakeOptions {
  /** The signed-in auth user, or null for no session. */
  user?: { id: string } | null;
  rows?: AdminRow[];
  /** What login_verification_status() returns. */
  rpc?: { data: string | null; error: { code: string; message: string } | null };
}

/**
 * Just enough of a Supabase client for the guard: auth.getUser(), a filterable
 * admin_users table, and the login_verification_status rpc. Filtering is real,
 * so an `.eq("active", true)` that went missing would fail a test.
 */
function fakeSupabase({ user = null, rows = [], rpc = { data: "not_required", error: null } }: FakeOptions) {
  return {
    auth: { getUser: async () => ({ data: { user } }) },
    rpc: async () => rpc,
    from: (table: string) => {
      expect(table).toBe("admin_users");
      const filters: Array<[string, unknown]> = [];
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => {
          filters.push([column, value]);
          return query;
        },
        maybeSingle: async () => ({
          data:
            rows
              .filter((row) => filters.every(([column, value]) => row[column as keyof AdminRow] === value))
              .map(({ id, role }) => ({ id, role }))[0] ?? null,
        }),
      };
      return query;
    },
  };
}

function signInAs(role: string, options: Partial<FakeOptions> & { active?: boolean } = {}) {
  const { active = true, ...rest } = options;
  const client = fakeSupabase({
    user: { id: "auth-1" },
    rows: [{ id: "admin-row-1", auth_user_id: "auth-1", role, active }],
    ...rest,
  });
  vi.mocked(createClient).mockResolvedValue(client as never);
  return client;
}

const NOT_ADMIN = { ok: false, message: "You don't have admin access." };
const WRONG_ROLE = { ok: false, message: "Only an Admin can do this — Moderators can only manage reviews." };

beforeEach(() => {
  vi.mocked(createClient).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe.each([
  ["requireAdmin", requireAdmin],
  ["requireAnyAdmin", requireAnyAdmin],
])("%s", (_name, guard) => {
  it("reports Supabase as not configured", async () => {
    vi.mocked(createClient).mockResolvedValue(null);
    expect(await guard()).toEqual({ ok: false, message: NOT_CONFIGURED.message });
  });

  it("refuses a request with no signed-in user", async () => {
    vi.mocked(createClient).mockResolvedValue(fakeSupabase({ user: null }) as never);
    expect(await guard()).toEqual(NOT_ADMIN);
  });

  it("refuses a signed-in user with no admin_users row", async () => {
    vi.mocked(createClient).mockResolvedValue(fakeSupabase({ user: { id: "auth-1" }, rows: [] }) as never);
    expect(await guard()).toEqual(NOT_ADMIN);
  });

  it("refuses a deactivated admin", async () => {
    signInAs("admin", { active: false });
    expect(await guard()).toEqual(NOT_ADMIN);
  });

  describe("Login Verification", () => {
    it("refuses an admin whose session still needs the emailed code", async () => {
      signInAs("admin", { rpc: { data: "pending", error: null } });
      expect(await guard()).toEqual(NOT_ADMIN);
    });

    it("refuses an admin who must set a password first", async () => {
      signInAs("admin", { rpc: { data: "password_required", error: null } });
      expect(await guard()).toEqual(NOT_ADMIN);
    });

    it("lets a verified session through", async () => {
      signInAs("admin", { rpc: { data: "verified", error: null } });
      expect(await guard()).toMatchObject({ ok: true });
    });

    it("treats a missing login_verification_status() as not required", async () => {
      signInAs("admin", { rpc: { data: null, error: { code: "42883", message: "function does not exist" } } });
      expect(await guard()).toMatchObject({ ok: true });
    });

    it("fails closed on any other verification error", async () => {
      signInAs("admin", { rpc: { data: null, error: { code: "XX000", message: "outage" } } });
      expect(await guard()).toEqual(NOT_ADMIN);
    });
  });
});

describe("requireAdmin (Admin role only)", () => {
  it("lets an Admin through with the client and caller", async () => {
    const client = signInAs("admin");
    expect(await requireAdmin()).toEqual({
      ok: true,
      supabase: client,
      caller: { id: "admin-row-1", role: "admin" },
    });
  });

  it("refuses a Moderator with the role-specific message", async () => {
    signInAs("moderator");
    expect(await requireAdmin()).toEqual(WRONG_ROLE);
  });

  it("refuses an unrecognised role rather than assuming it is an admin", async () => {
    signInAs("viewer");
    expect(await requireAdmin()).toEqual(WRONG_ROLE);
  });
});

describe("requireAnyAdmin (Moderators allowed)", () => {
  it("lets a Moderator through", async () => {
    signInAs("moderator");
    expect(await requireAnyAdmin()).toMatchObject({ ok: true, caller: { role: "moderator" } });
  });

  it("lets an Admin through", async () => {
    signInAs("admin");
    expect(await requireAnyAdmin()).toMatchObject({ ok: true, caller: { role: "admin" } });
  });
});
