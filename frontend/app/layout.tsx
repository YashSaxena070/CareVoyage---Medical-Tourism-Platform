import type { Metadata, Viewport } from "next";
import { EarlyInput } from "@/components/early-input";
import { DirectionProvider } from "@/components/ui/direction";
import { Toaster } from "@/components/ui/sonner";
import { directionOf } from "@/i18n/config";
import { EARLY_INPUT_SCRIPT } from "@/lib/early-input";
import { getLocale, getNonce } from "@/lib/server/request";
import { SITE_URL } from "@/lib/server/site";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "CareVoyage", template: "%s | CareVoyage" },
  applicationName: "CareVoyage",
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#0b1f33" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const direction = directionOf(locale);
  return (
    <html lang={locale} dir={direction} className={fontVariables}>
      <head>
        {/* Browsers hide the nonce from scripts, so React would report a difference here */}
        <script nonce={await getNonce()} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: EARLY_INPUT_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <DirectionProvider dir={direction}>
          {children}
          <Toaster dir={direction} position="bottom-center" />
        </DirectionProvider>
        <EarlyInput />
      </body>
    </html>
  );
}
