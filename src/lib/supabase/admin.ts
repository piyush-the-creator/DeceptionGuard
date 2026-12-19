import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/config/environment";

/**
 * Creates a privileged Supabase service-role client.
 * ONLY for trusted server-side operations (e.g., audit persistence, system evaluation).
 * Never expose or import in client code.
 */
export function createSupabaseAdminClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = getServerEnv();
  return createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
