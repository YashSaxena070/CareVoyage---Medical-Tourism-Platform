import type { Metadata } from "next";
import { VerifyEmail } from "@/features/auth/code-forms";
import { getAgency } from "@/lib/server/catalogue";
import { getDictionary } from "@/lib/server/request";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getDictionary()).auth.verify.title });

export default async function VerifyEmailPage() {
  const { demo, demoInbox } = await getAgency();
  return <VerifyEmail demo={demo ? { inbox: demoInbox } : null} />;
}
