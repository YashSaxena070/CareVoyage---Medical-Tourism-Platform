import { InquiryDetail } from "@/features/patient/inquiry-detail";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.inquiries.title);

export default async function Page({ params }: PageProps<"/patient/inquiries/[id]">) {
  return <InquiryDetail id={(await params).id} />;
}
