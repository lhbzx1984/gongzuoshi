import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import MemberTable from "@/components/admin/member-table";

export default async function AdminMembersPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data: members } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });

  return <MemberTable members={(members ?? []) as Profile[]} currentUserId={auth.user.id} />;
}
