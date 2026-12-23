import type { Metadata } from "next";
import { MessageCentre } from "@/features/agency/messages";

export const metadata: Metadata = { title: "Messages" };

export default function Page() {
  return <MessageCentre />;
}
