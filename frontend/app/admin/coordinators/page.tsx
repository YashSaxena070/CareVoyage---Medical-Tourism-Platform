import type { Metadata } from "next";
import { Coordinators } from "@/features/admin/coordinators";

export const metadata: Metadata = { title: "Coordinators" };

export default function Page() {
  return <Coordinators />;
}
