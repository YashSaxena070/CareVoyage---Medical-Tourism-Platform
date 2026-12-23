import type { Metadata } from "next";
import { TravelBoard } from "@/features/agency/travel-board";

export const metadata: Metadata = { title: "Travel" };

export default function Page() {
  return <TravelBoard />;
}
