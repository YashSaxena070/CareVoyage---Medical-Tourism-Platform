import type { Metadata } from "next";
import { Reviews } from "@/features/admin/reviews";

export const metadata: Metadata = { title: "Patient reviews" };

export default function Page() {
  return <Reviews />;
}
