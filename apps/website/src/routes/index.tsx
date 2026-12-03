import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/features/home/page";
import { pageHead } from "@/app/seo/head";
import { site } from "@/app/site";

export const Route = createFileRoute("/")({
  head: ({ match }) => pageHead(match.fullPath, site.title, site.description),
  component: HomePage,
});
