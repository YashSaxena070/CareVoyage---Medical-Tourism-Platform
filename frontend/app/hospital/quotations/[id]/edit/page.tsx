import type { Metadata } from "next";
import { EditQuotation } from "@/features/care/quotation-editor";

export const metadata: Metadata = { title: "Edit quotation" };

export default async function Page({ params }: PageProps<"/hospital/quotations/[id]/edit">) {
  return <EditQuotation id={(await params).id} />;
}
