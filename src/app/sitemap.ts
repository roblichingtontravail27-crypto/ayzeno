import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://www.ayzeno.space";
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/dashboard/topup`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/dashboard/meru`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
  ];
}
