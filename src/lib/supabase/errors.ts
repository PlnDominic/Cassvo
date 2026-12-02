interface PostgrestErrorLike {
  code?: string;
  message?: string;
}

/**
 * True when `table` doesn't exist yet: Postgres "undefined_table" (42P01) or
 * PostgREST's schema-cache equivalent (PGRST205). Lets a feature degrade
 * gracefully until its supabase/proposed migration has been run.
 */
export function isMissingTableError(error: PostgrestErrorLike | null, table: string) {
  return error?.code === "42P01" || error?.code === "PGRST205" || Boolean(error?.message?.includes(table));
}

/** Column counterpart of {@link isMissingTableError}: Postgres 42703 or PostgREST PGRST204. */
export function isMissingColumnError(error: PostgrestErrorLike | null, column: string) {
  return error?.code === "42703" || error?.code === "PGRST204" || Boolean(error?.message?.includes(column));
}
