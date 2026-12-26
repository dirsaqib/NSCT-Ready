import type { MetadataRoute } from "next";
const SITE = "https://tayarihub.sim-fusion.com";
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const p = (path: string, priority: number, changeFrequency: "daily" | "weekly" | "monthly") => ({ url: `${SITE}${path}`, lastModified: now, changeFrequency, priority });
  return [p("/", 1, "daily"), p("/nsct", 0.9, "weekly"), p("/nsct-mock-test", 0.9, "weekly"), p("/nsct-syllabus", 0.8, "weekly"), p("/try", 0.9, "weekly"), p("/tools", 0.7, "monthly"), p("/signup", 0.6, "monthly"), p("/signup/focal", 0.5, "monthly"), p("/help", 0.4, "monthly"), p("/privacy", 0.2, "monthly"), p("/terms", 0.2, "monthly")];
}
