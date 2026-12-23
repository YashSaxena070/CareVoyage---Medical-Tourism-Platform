import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { legal } = await getDictionary();
  return pageMetadata("/medical-disclaimer", legal.disclaimerTitle, legal.disclaimerText);
}

export default async function MedicalDisclaimerPage() {
  const { legal } = await getDictionary();
  return (
    <LegalPage title={legal.disclaimerTitle} text={legal.disclaimerText} updated="2026-12-01">
      <h2>In an emergency</h2>
      <p>Call your local emergency number or go to the nearest hospital. CareVoyage does not handle emergencies and cannot answer urgent medical questions.</p>
      <h2>Information, not advice</h2>
      <p>
        The texts on this website describe treatments in general. They do not take your health into account and do not replace a conversation with a doctor. Do not start, stop or change a treatment because of something you read
        here.
      </p>
      <h2>Who decides</h2>
      <p>
        Only licensed doctors assess whether a treatment is suitable for you, which risks it has and whether you can travel. Our coordinators organise. They do not diagnose, recommend treatments or interpret reports.
      </p>
      <h2>Results and risks</h2>
      <p>
        Every treatment has risks, and results differ from person to person. No one can promise a result. Ask the doctor about risks, alternatives and the time you need to recover before you decide, and speak to your doctor at
        home as well.
      </p>
      <h2>Travelling after treatment</h2>
      <p>Long flights can be dangerous after some procedures. Book your return only when your doctor in India has confirmed that you can fly. The stays shown here are typical and may be longer for you.</p>
      <h2>Automated texts</h2>
      <p>
        Some texts, for example answers of the assistant or summaries of documents, are written with automated tools. They are marked, they can contain mistakes and they are never medical advice.
      </p>
      <h2>Hospitals and doctors</h2>
      <p>
        We check documents before we publish a profile. This check is not a judgement about medical quality and not a recommendation. Accreditations are issued by independent bodies, and you can verify a certificate number with
        them.
      </p>
      <h2>Patient stories</h2>
      <p>Stories describe the experience of one person. Yours can be different.</p>
    </LegalPage>
  );
}
