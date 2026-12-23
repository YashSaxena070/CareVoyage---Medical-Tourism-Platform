import type { Metadata } from "next";
import { Roles } from "@/features/admin/roles";

export const metadata: Metadata = { title: "Permissions" };

export default function Page() {
  return <Roles />;
}
