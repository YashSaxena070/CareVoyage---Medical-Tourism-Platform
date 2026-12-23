import type { Metadata } from "next";
import { InquiryView } from "@/features/agency/inquiries";

export const metadata: Metadata = { title: "Inquiry" };

export default async function Page({ params }: PageProps<"/coordinator/inquiries/[id]">) {
  return <InquiryView id={(await params).id} />;
}
