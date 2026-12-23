import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/server/site";

// The address of the website is a setting of the server, not of the build
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/patient", "/hospital/", "/doctor/", "/coordinator", "/travel-partner", "/admin", "/account"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
