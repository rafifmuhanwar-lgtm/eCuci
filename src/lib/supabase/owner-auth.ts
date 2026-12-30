import { cookies } from "next/headers";
import { createServerSupabase } from "./server";
import { createAdminSupabase } from "./admin";
import { StoreData } from "@/lib/types";

export const ACTIVE_STORE_COOKIE = "ecuci_active_store_id";

export async function getAuthenticatedOwnerStore(): Promise<{
  user: { id: string; email?: string | null };
  store: StoreData | null;
  stores: StoreData[];
  admin: NonNullable<ReturnType<typeof createAdminSupabase>>;
} | null> {
  const authClient = await createServerSupabase();
  const admin = createAdminSupabase();
  if (!authClient || !admin) return null;

  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user) return null;

  const { data: storesData } = await admin
    .from("stores")
    .select("*")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: true });

  const stores = (storesData as StoreData[] | null) ?? [];
  let activeStore: StoreData | null = stores[0] ?? null;

  try {
    const cookieStore = await cookies();
    const activeId = cookieStore.get(ACTIVE_STORE_COOKIE)?.value;
    if (activeId) {
      const matched = stores.find((s) => s.id === activeId);
      if (matched) activeStore = matched;
    }
  } catch {
    // Ignore cookies() outside request context
  }

  return {
    user: { id: user.id, email: user.email },
    store: activeStore,
    stores,
    admin,
  };
}
