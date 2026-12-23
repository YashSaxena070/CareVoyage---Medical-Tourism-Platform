import type { Metadata } from "next";
import { PageHead } from "@/components/workspace/page";
import { Availability } from "@/features/care/slots";

export const metadata: Metadata = { title: "Availability" };

export default function Page() {
  return (
    <>
      <PageHead title="Availability" text="Times at which you can see patients by video. You and your hospital offer them to patients." />
      <Availability path="/doctor/slots" />
    </>
  );
}
