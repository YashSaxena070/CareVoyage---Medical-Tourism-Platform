import { redirect } from "next/navigation";
import { QuotationCompare } from "@/features/patient/quotations";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.quotations.compareTitle);

export default async function Page({ searchParams }: PageProps<"/patient/quotations/compare">) {
  const { inquiry } = await searchParams;
  if (typeof inquiry !== "string") redirect("/patient/quotations");
  return <QuotationCompare inquiry={inquiry} />;
}
