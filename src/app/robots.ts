import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/dashboard/topup", "/dashboard/meru"],
        disallow: ["/api/", "/dashboard/admin", "/dashboard/wallet"],
      },
    ],
    sitemap: "https://www.ayzeno.space/sitemap.xml",
  };
}
