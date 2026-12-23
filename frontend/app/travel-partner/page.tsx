import type { Metadata } from "next";
import { PartnerBookings } from "@/features/travel-partner/bookings";

export const metadata: Metadata = { title: "Bookings" };

export default function Page() {
  return <PartnerBookings />;
}
