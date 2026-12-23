import type { Metadata } from "next";
import { InquiryList } from "@/features/agency/inquiries";

export const metadata: Metadata = { title: "Inquiries" };

export default function Page() {
  return <InquiryList />;
}
