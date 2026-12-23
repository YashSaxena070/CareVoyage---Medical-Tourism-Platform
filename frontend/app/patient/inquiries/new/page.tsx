import { NewInquiry } from "@/features/patient/new-inquiry";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.newInquiry.title);

export default async function Page({ searchParams }: PageProps<"/patient/inquiries/new">) {
  const { treatment, hospital } = await searchParams;
  return <NewInquiry treatment={typeof treatment === "string" ? treatment : undefined} hospital={typeof hospital === "string" ? hospital : undefined} />;
}
