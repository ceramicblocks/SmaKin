import { createClient } from "@/lib/supabase/server";
import { DEV_BYPASS_AUTH, DEV_USER_ID } from "@/lib/dev";

export async function getAuthUser(): Promise<{ id: string } | null> {
  if (DEV_BYPASS_AUTH) {
    return { id: DEV_USER_ID };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user ? { id: user.id } : null;
}
