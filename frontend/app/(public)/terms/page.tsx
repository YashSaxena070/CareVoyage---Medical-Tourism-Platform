import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";
import { SiteLink } from "@/components/site/site-link";
import { getAgency } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { legal } = await getDictionary();
  return pageMetadata("/terms", legal.termsTitle, legal.termsText);
}

export default async function TermsPage() {
  const [{ legal }, agency] = await Promise.all([getDictionary(), getAgency()]);
  return (
    <LegalPage title={legal.termsTitle} text={legal.termsText} updated="2026-12-01">
      <h2>What we do</h2>
      <p>
        {agency.name} (&quot;CareVoyage&quot;) organises treatment journeys to India. We collect documents, introduce you to hospitals, arrange consultations, obtain quotations, and book or arrange travel services. We are not a hospital and
        we do not provide medical care.
      </p>
      <h2>What we do not do</h2>
      <p>
        We do not give medical advice, make diagnoses or decide whether you are fit for a treatment or a flight. Licensed doctors do. Please read our <SiteLink href="/medical-disclaimer">medical disclaimer</SiteLink>.
      </p>
      <h2>Your account</h2>
      <ul>
        <li>You must be an adult and give correct information. Upload only documents that are yours or that you may share.</li>
        <li>Keep your password to yourself and tell us if somebody else may know it.</li>
        <li>We verify your identity before a hospital plans your treatment. This check says nothing about your medical suitability.</li>
      </ul>
      <h2>Prices and quotations</h2>
      <ul>
        <li>Prices on the public website are market estimates or indicative ranges. They are not offers.</li>
        <li>A quotation is prepared by a hospital for you. It is provisional until the hospital and the doctor have confirmed it, and valid until the date printed on it.</li>
        <li>Quotations are made in Indian rupees. Amounts in other currencies are conversions for your information.</li>
        <li>The final hospital bill can differ if your condition requires different care. The hospital explains such changes to you.</li>
      </ul>
      <h2>Our fee and payments</h2>
      <ul>
        <li>We charge a service fee and show it before you accept a quotation. It is invoiced separately from the charges of the hospital.</li>
        <li>Online payments go through a payment provider. We do not receive your card details.</li>
        <li>You pay the hospital for your treatment directly, on the basis of its own invoice.</li>
      </ul>
      <h2>Cancelling</h2>
      <ul>
        <li>You can stop at any time before treatment. Tell your coordinator, so that appointments and bookings can be cancelled.</li>
        <li>We refund our fee for services we have not yet provided. Costs that hotels, airlines or hospitals charge for a cancellation are passed on as they are.</li>
      </ul>
      <h2>Travel</h2>
      <p>
        Airlines, hotels and transport companies provide their services under their own conditions. Visa decisions are made by the Indian authorities. We help with the application but cannot promise a result. We recommend a travel
        insurance that covers medical treatment abroad.
      </p>
      <h2>Responsibility</h2>
      <p>
        The hospital and its doctors are responsible for medical treatment and its result. We are responsible for carrying out our own services with care. Nothing in these terms limits rights that the law gives you as a consumer or
        our liability where it cannot be limited by law.
      </p>
      <h2>Reviews</h2>
      <p>You may publish a review after your journey if you agree to its publication. We publish positive and critical reviews alike, and remove texts that name other people or break the law.</p>
      <h2>Law and disputes</h2>
      <p>Indian law applies, together with the consumer protection rules of the country you live in where they cannot be waived. Please write to us first: most problems can be solved quickly.</p>
    </LegalPage>
  );
}
