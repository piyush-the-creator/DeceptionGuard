import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/config/public-env";

/**
 * Creates a Supabase client for use in Client Components.
 * Uses only public anon key; all data access is enforced by RLS.
 */
export function createSupabaseBrowserClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getPublicEnv();
  return createBrowserClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
