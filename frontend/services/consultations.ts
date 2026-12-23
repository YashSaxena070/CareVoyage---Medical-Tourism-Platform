import { api } from "@/lib/api";
import type { JoinLink } from "@/types/api";

/** The address of the video room is handed out only to the people of this consultation, and only close to its time. */
export async function joinConsultation(id: string) {
  const tab = window.open("", "_blank");
  try {
    const { url } = await api.post<JoinLink>(`/consultations/${id}/join`);
    if (tab) {
      tab.opener = null;
      tab.location.replace(url);
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
}
