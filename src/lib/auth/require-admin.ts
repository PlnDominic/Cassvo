import { NOT_CONFIGURED } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { getLoginVerificationStatus, isLoginVerified } from "./login-verification-status";

type ServerSupabaseClient = NonNullable<Awaited<ReturnType<typeof createClient>>>;

interface CallerAdmin {
  id: string;
  role: string;
}

/**
 * The signed-in caller's own admin_users row (id + role), or null if
 * they're not signed in or aren't an active admin at all.
 *
 * middleware.ts and RLS's is_admin() both already gate on "is there an
 * active admin_users row" — this exists for the *next* question, which
 * neither of those answers: which role. `admin_users.role` distinguishes
 * 'admin' from 'moderator', but is_admin() (and therefore every RLS
 * policy keyed off it) treats them identically. Actions that should be
 * admin-only — not just any active dashboard user — need this app-level
 * check instead, since RLS won't stop a moderator on its own.
 */
export async function getCallerAdmin(supabase: ServerSupabaseClient): Promise<CallerAdmin | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("admin_users")
    .select("id, role")
    .eq("auth_user_id", user.id)
    .eq("active", true)
    .maybeSingle();
  if (!data) return null;

  // Most callers go on to use the service-role client, which skips RLS
  // and with it is_admin()'s own Login Verification check, so this has
  // to apply it too.
  if (!isLoginVerified(await getLoginVerificationStatus(supabase))) return null;

  return data;
}

const NOT_ADMIN_MESSAGE = "You don't have admin access.";
const NOT_ADMIN_ROLE_MESSAGE = "Only an Admin can do this — Moderators can only manage reviews.";

/** Either a refusal to hand straight back to the client, or the session client and caller to carry on with. */
type AdminGate =
  | { ok: false; message: string }
  | { ok: true; supabase: ServerSupabaseClient; caller: CallerAdmin };

async function gate(adminOnly: boolean): Promise<AdminGate> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, message: NOT_CONFIGURED.message };

  const caller = await getCallerAdmin(supabase);
  if (!caller) return { ok: false, message: NOT_ADMIN_MESSAGE };
  if (adminOnly && caller.role !== "admin") return { ok: false, message: NOT_ADMIN_ROLE_MESSAGE };

  return { ok: true, supabase, caller };
}

/**
 * Guard for server actions that only an Admin may run — not a Moderator.
 * RLS can't enforce this on its own (is_admin() ignores role), so every such
 * action must start with:
 *
 *   const gate = await requireAdmin();
 *   if (!gate.ok) return gate;
 */
export const requireAdmin = () => gate(true);

/**
 * Guard for actions open to any active admin_users row, Moderators included
 * (review moderation). Prefer {@link requireAdmin} unless that is the intent.
 */
export const requireAnyAdmin = () => gate(false);
