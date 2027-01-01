import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";
import { SiteLink } from "@/components/site/site-link";
import { getAgency } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { legal } = await getDictionary();
  return pageMetadata("/privacy", legal.privacyTitle, legal.privacyText);
}

export default async function PrivacyPage() {
  const [{ legal }, agency] = await Promise.all([getDictionary(), getAgency()]);
  return (
    <LegalPage title={legal.privacyTitle} text={legal.privacyText} updated="2026-12-01">
      <h2>Who is responsible</h2>
      <p>
        {agency.name}, {agency.address}. For every question about your data, write to <a href={`mailto:${agency.email}`}>{agency.email}</a>.
      </p>
      <h2>Which data we collect</h2>
      <ul>
        <li>Account details: name, email address, phone number, country, date of birth, preferred language and an emergency contact.</li>
        <li>Identity documents: a passport or another official document, so that we know who we act for and can help with a medical visa.</li>
        <li>Medical information: what you write in an inquiry, the reports you upload, and what a doctor writes in an assessment or a follow-up.</li>
        <li>Journey details: appointments, flights, accommodation, transport and the needs you tell us about, for example a wheelchair.</li>
        <li>Payment records: invoices, amounts, status and the reference of the payment provider. We never see or store card numbers.</li>
        <li>Technical data: IP address, browser and time of sign-ins, and a log of who opened which record.</li>
      </ul>
      <h2>Why we use it</h2>
      <ul>
        <li>To organise the journey you asked for. This is our contract with you.</li>
        <li>To share medical information with a hospital. We do this only with your explicit consent for that hospital.</li>
        <li>To keep accounts, prevent misuse and answer authorities where the law requires it.</li>
      </ul>
      <p>We do not sell data, we do not use it for advertising and we do not build profiles.</p>
      <h2>Who can see it</h2>
      <ul>
        <li>Your coordinator and the administrators who supervise the service.</li>
        <li>A hospital and its doctors, but only after you agreed to share an inquiry with this hospital. When you withdraw your consent, access ends at once. A hospital must keep what it needs by law about care it already provided.</li>
        <li>Drivers, hotels and other travel partners. They receive a name, a phone number, times and practical needs. They never receive medical records.</li>
        <li>Providers that work for us under contract: hosting, email and messages, video calls, payments and the language model of the assistant.</li>
        <li>The payment provider, Razorpay or Stripe, when you pay online. You see its name before you enter your card details there.</li>
        <li>OpenStreetMap, but only when you open a map. Its server then sees your IP address and the part of the map you look at, never your name.</li>
      </ul>
      <h2>Data in other countries</h2>
      <p>
        Our service and the hospitals are in India. If you live elsewhere, your data travels to India because the treatment you ask about takes place there. We protect it in the same way for everybody, whatever the rules in
        your country are.
      </p>
      <h2>Automated tools</h2>
      <p>
        The assistant on this website answers general questions. An external language model can help with the answer. Names, contact details and identity numbers that our software recognises in your question are removed first. Please do not write health details there. Inside your account, a tool can read your documents and suggest what they contain. It runs only if you switch it on, and
        you can switch it off again. People check the results. No automated tool makes a medical decision or a decision about you.
      </p>
      <h2>How long we keep it</h2>
      <ul>
        <li>Identity and travel documents: 12 months after the upload.</li>
        <li>Medical documents: 36 months after the upload, so that you can come back with questions.</li>
        <li>A document that you delete yourself is erased within eight days. Encrypted backups are overwritten after 30 days.</li>
        <li>Invoices and payment records: as long as tax law requires.</li>
        <li>You can ask us to delete your account earlier. We then remove everything we are not legally obliged to keep.</li>
      </ul>
      <h2>How we protect it</h2>
      <p>
        Data is encrypted on its way and in storage. Documents are kept in private storage and open only through links that expire within minutes. Staff sign in with a second step, see only what their role needs, and every access to a
        medical record is written to a log.
      </p>
      <h2>Cookies</h2>
      <p>
        We use only cookies that the website needs: some keep you signed in and protect your session, others remember the country and currency you chose. There are no advertising or tracking cookies.
      </p>
      <h2>Your rights</h2>
      <p>
        You can see and correct your data in your account, download your documents, withdraw a consent and ask for deletion there. You can also write to us. If you think we handle your data wrongly, you can complain to the data
        protection authority in your country or in India.
      </p>
      <h2>Children</h2>
      <p>Accounts are for adults. A parent or legal guardian can ask us to organise treatment for a child.</p>
      <h2>Changes</h2>
      <p>
        When we change this policy in a way that matters to you, we tell you by email and ask again where your consent is needed. See also our <SiteLink href="/terms">terms of use</SiteLink>.
      </p>
    </LegalPage>
  );
}
