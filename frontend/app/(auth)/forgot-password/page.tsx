import type { Metadata } from "next";
import { ForgotPassword } from "@/features/auth/code-forms";
import { getDictionary } from "@/lib/server/request";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getDictionary()).auth.forgot.title });

export default function ForgotPasswordPage() {
  return <ForgotPassword />;
}
