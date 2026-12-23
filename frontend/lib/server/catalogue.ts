import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type {
  AgencyView, Comparison, CountryView, DoctorCard, DoctorDetail, FaqView, HospitalCard, HospitalDetail, PageResponse, RateView, ReviewView, SpecialtyView, TreatmentCard,
  TreatmentDetail, VisitorContext,
} from "@/types/api";
import { optionalData, publicData, visitorData } from "./api";

export const CURRENCIES = ["USD", "GBP", "EUR", "CAD", "AUD", "AED", "SAR", "INR"];

export const getAgency = cache(() => publicData<AgencyView>("/agency"));
export const getCountries = cache(() => publicData<CountryView[]>("/countries"));
export const getSpecialties = cache(() => publicData<SpecialtyView[]>("/specialties"));
export const getHospitalCities = cache(() => publicData<string[]>("/hospital-cities"));
export const getRates = cache(() => publicData<RateView[]>("/currencies"));
export const getFaqs = cache((featured?: boolean) => publicData<FaqView[]>("/faqs", { featured }));

export const getTreatments = cache((filter: { q?: string; specialty?: string; popular?: boolean; page?: number; size?: number } = {}) =>
  publicData<PageResponse<TreatmentCard>>("/treatments", { size: 60, ...filter }),
);
export const getTreatment = cache((slug: string) => publicData<TreatmentDetail>(`/treatments/${encodeURIComponent(slug)}`));

export const getHospitals = cache((filter: { q?: string; city?: string; specialty?: string; treatment?: string; featured?: boolean; page?: number; size?: number } = {}) =>
  publicData<PageResponse<HospitalCard>>("/hospitals", filter),
);
export const getHospital = cache((slug: string) => publicData<HospitalDetail>(`/hospitals/${encodeURIComponent(slug)}`));

export const getDoctors = cache((filter: { q?: string; specialty?: string; hospital?: string; language?: string; featured?: boolean; page?: number; size?: number } = {}) =>
  publicData<PageResponse<DoctorCard>>("/doctors", filter),
);
export const getDoctor = cache((slug: string) => publicData<DoctorDetail>(`/doctors/${encodeURIComponent(slug)}`));

export const getReviews = cache((filter: { hospital?: string; treatment?: string; page?: number; size?: number } = {}) =>
  publicData<PageResponse<ReviewView>>("/reviews", filter),
);

export interface CompareInput {
  treatment: string;
  country: string;
  currency: string;
  hospital?: string;
  companions?: number;
}
/** Null when there is nothing to compare, for example for a country without figures. */
export const getComparison = (input: CompareInput) => optionalData<Comparison>("/compare", { ...input });

export interface Visitor {
  country: string;
  currency: string;
}

/** Country and currency for prices: chosen by the visitor, otherwise found by the backend. */
export const getVisitor = cache(async (): Promise<Visitor> => {
  const jar = await cookies();
  const country = jar.get("cv_country")?.value;
  const currency = jar.get("cv_currency")?.value;
  if (country && /^[A-Z]{2}$/.test(country) && currency && CURRENCIES.includes(currency)) {
    const known = (await getCountries()).some((c) => c.code === country);
    if (known) return { country, currency };
  }
  const found = await visitorData<VisitorContext>("/context");
  return found ? { country: found.country.code, currency: found.currency } : { country: "US", currency: "USD" };
});

/** Prices in India are kept in rupees. This is only a conversion for the reader. */
export const inCurrency = (inr: number, currency: string, rates: RateView[]) => (currency === "INR" ? inr : inr * (rates.find((r) => r.currency === currency)?.rate ?? 0));

/** Finds the slug for the English specialty names that hospitals carry. */
export const specialtyIndex = (specialties: SpecialtyView[]): Record<string, string> => Object.fromEntries(specialties.map((s) => [s.name, s.slug]));
