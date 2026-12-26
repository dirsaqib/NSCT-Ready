import type { MetadataRoute } from "next";
const SITE = "https://tayarihub.sim-fusion.com";
/** Only the production site is open to search engines. Staging and previews are closed. */
export default function robots(): MetadataRoute.Robots {
  const live = process.env.VERCEL_ENV === "production";
  if (!live) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/dashboard", "/results", "/report", "/students", "/mock", "/signin", "/verify", "/change-password"] }], sitemap: `${SITE}/sitemap.xml`, host: SITE };
}
