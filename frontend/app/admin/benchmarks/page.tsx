import type { Metadata } from "next";
import { Benchmarks } from "@/features/admin/benchmarks";

export const metadata: Metadata = { title: "Price benchmarks" };

export default function Page() {
  return <Benchmarks />;
}
