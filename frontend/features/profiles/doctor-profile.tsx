import type { ReactNode } from "react";
import { BulletList, Facts } from "@/components/site/section";
import { Panel } from "@/components/workspace/page";
import { inr, languageName, number } from "@/lib/format";
import type { DoctorProfileView } from "@/types/api";
import { useSpecialtyNames } from "./shared";

/** What a doctor's profile says, for the hospital and for the administrator who checks it. */
export function DoctorProfile({ doctor: d, account }: { doctor: DoctorProfileView; account: ReactNode }) {
  const specialties = useSpecialtyNames(d.specialtySlugs);
  return (
    <Panel title="Profile">
      <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-2">
        <div className="space-y-5">
          <p className="leading-7 whitespace-pre-line">{d.bio}</p>
          <BulletList items={d.qualifications} />
        </div>
        <Facts
          items={[
            ["Medical council", d.registrationCouncil],
            ["Registration number", d.registrationNumber],
            ["Specialties", specialties],
            ["Years of experience", number(d.yearsExperience)],
            ["Languages", d.languages.map((l) => languageName(l)).join(", ")],
            ["Consultation", `${inr(d.consultationFeeInr)}, ${d.consultationMinutes} minutes`],
            ["Account", d.accountEmail ?? account],
          ]}
        />
      </div>
    </Panel>
  );
}
