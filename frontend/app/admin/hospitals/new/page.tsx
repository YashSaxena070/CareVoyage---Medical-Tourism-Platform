import type { Metadata } from "next";
import { NewHospital } from "@/features/admin/hospitals";

export const metadata: Metadata = { title: "Add a hospital" };

export default function Page() {
  return <NewHospital />;
}
