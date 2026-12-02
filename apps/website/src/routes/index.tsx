import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/features/home/page";
import { pageHead } from "@/infrastructure/seo/head";
import { site } from "@/site";

export const Route = createFileRoute("/")({
  head: ({ match }) => pageHead(match.fullPath, site.title, site.description),
  component: HomePage,
});
