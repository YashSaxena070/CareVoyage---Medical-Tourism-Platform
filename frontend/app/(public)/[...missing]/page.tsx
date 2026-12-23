import { notFound } from "next/navigation";

/** Unknown addresses show the "not found" page with the normal header and footer. */
export default function Missing() {
  notFound();
}
