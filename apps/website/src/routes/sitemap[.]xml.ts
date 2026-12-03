import { createFileRoute } from "@tanstack/react-router";
import { sitemapResponse } from "@/features/site-seo/sitemap";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: () => sitemapResponse("GET"),
      HEAD: () => sitemapResponse("HEAD"),
      ANY: ({ request }) => sitemapResponse(request.method),
    },
  },
});
