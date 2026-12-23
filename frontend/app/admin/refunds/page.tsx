import type { Metadata } from "next";
import { Refunds } from "@/features/admin/refunds";

export const metadata: Metadata = { title: "Refunds" };

export default function Page() {
  return <Refunds />;
}
