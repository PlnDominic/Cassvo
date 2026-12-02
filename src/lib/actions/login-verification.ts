"use server";

import { createClient } from "@/lib/supabase/server";
import { NOT_CONFIGURED, type ActionResult } from "@/lib/action-result";
import { sendLoginCode, verifyLoginCode } from "@/lib/auth/login-code";

export async function resendLoginCode(): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return NOT_CONFIGURED;
  return sendLoginCode(supabase);
}

export async function submitLoginCode(code: string): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return NOT_CONFIGURED;
  return verifyLoginCode(supabase, code);
}

/** Lets someone stuck on the code screen start over with a different account. */
export async function signOutOfPendingLogin(): Promise<void> {
  const supabase = await createClient();
  await supabase?.auth.signOut({ scope: "local" });
}
