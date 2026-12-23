import type { Metadata } from "next";
import { NewUser } from "@/features/admin/users";

export const metadata: Metadata = { title: "Invite a colleague" };

export default function Page() {
  return <NewUser />;
}
