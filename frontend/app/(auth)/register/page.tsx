import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/register-form";
import { getCountries, getVisitor } from "@/lib/server/catalogue";
import { getDictionary } from "@/lib/server/request";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getDictionary()).auth.register.title });

export default async function RegisterPage() {
  const [countries, visitor] = await Promise.all([getCountries(), getVisitor()]);
  return <RegisterForm countries={countries.map((c) => c.code)} country={visitor.country} />;
}
