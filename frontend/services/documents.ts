import { api } from "@/lib/api";
import type { DownloadLink } from "@/types/api";

/**
 * Opens a document through a link that works for a few minutes only.
 * The tab is opened first, because browsers block tabs that open after a request.
 */
export async function openDocument(id: string) {
  const tab = window.open("", "_blank");
  try {
    const link = await api.get<DownloadLink>(`/documents/${id}/download-url`);
    if (tab) {
      tab.opener = null;
      tab.location.replace(link.url);
    } else {
      window.location.assign(link.url);
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
}
