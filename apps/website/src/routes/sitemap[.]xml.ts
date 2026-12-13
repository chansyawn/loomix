import { createFileRoute } from "@tanstack/react-router";
import { sitemapResponse } from "@/features/site-seo/sitemap";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      ANY: ({ request }) => sitemapResponse(request),
    },
  },
});
