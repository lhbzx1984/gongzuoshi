import { createClient } from "@/lib/supabase/server";
import type { Invite } from "@/lib/types";
import InviteManager from "@/components/admin/invite-manager";

export default async function AdminInvitesPage() {
  const supabase = await createClient();
  const { data: invites } = await supabase
    .from("invites")
    .select("*")
    .order("created_at", { ascending: false });

  return <InviteManager invites={(invites ?? []) as Invite[]} />;
}
