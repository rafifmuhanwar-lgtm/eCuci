import { createServerSupabase } from "./server";
import { createAdminSupabase } from "./admin";
import { StoreData } from "@/lib/types";

export async function getAuthenticatedOwnerStore(): Promise<{
  user: { id: string; email?: string | null };
  store: StoreData | null;
  admin: NonNullable<ReturnType<typeof createAdminSupabase>>;
} | null> {
  const authClient = await createServerSupabase();
  const admin = createAdminSupabase();
  if (!authClient || !admin) return null;

  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user) return null;

  const { data: store } = await admin
    .from("stores")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  return {
    user: { id: user.id, email: user.email },
    store: (store as StoreData | null) ?? null,
    admin,
  };
}
