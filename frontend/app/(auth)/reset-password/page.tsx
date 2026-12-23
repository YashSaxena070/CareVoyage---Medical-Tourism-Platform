import type { Metadata } from "next";
import { ResetPassword } from "@/features/auth/code-forms";
import { getAgency } from "@/lib/server/catalogue";
import { getDictionary } from "@/lib/server/request";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getDictionary()).auth.reset.title });

export default async function ResetPasswordPage() {
  const { demo, demoInbox } = await getAgency();
  return <ResetPassword demo={demo ? { inbox: demoInbox } : null} />;
}
