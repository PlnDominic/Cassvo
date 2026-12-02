/** The outcome every server action reports back to its caller. */
export interface ActionResult {
  ok: boolean;
  message: string;
}

export const NOT_CONFIGURED: ActionResult = {
  ok: false,
  message: "Supabase is not configured yet — changes cannot be saved.",
};
