import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/features/home/page";
import { pageHead } from "@/features/site-seo/head";
import { m } from "@/paraglide/messages.js";

export const Route = createFileRoute("/")({
  head: ({ match }) => pageHead(match.fullPath, m.site_title(), m.site_description()),
  component: HomePage,
});
