import { createServerSupabase } from "./server";
import { createAdminSupabase } from "./admin";

export function isMasterAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const list = (process.env.MASTER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (list.length === 0) return false;
  return list.includes(email.toLowerCase());
}

export async function getAuthenticatedMasterAdmin() {
  const authClient = await createServerSupabase();
  const admin = createAdminSupabase();
  if (!authClient || !admin) return null;

  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user || !isMasterAdminEmail(user.email)) {
    return null;
  }

  return {
    user: { id: user.id, email: user.email },
    admin,
  };
}
