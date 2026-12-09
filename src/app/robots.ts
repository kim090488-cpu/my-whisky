import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/",
          "/me",
          "/me/",
          "/api",
          "/auth",
          "/contribute",
          "/_next",
          "/account/",
        ],
      },
    ],
    sitemap: "https://dswhiskey.com/sitemap.xml",
    host: "https://dswhiskey.com",
  };
}
