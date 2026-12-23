import type { Metadata } from "next";
import { SignIn } from "@/features/auth/sign-in";
import { getDictionary } from "@/lib/server/request";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getDictionary()).auth.signIn.title });

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return <SignIn next={typeof next === "string" ? next : undefined} />;
}
