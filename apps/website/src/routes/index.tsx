import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/features/home/page";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/")({
  head: ({ match }) => staticPageHead(match.fullPath),
  component: HomePage,
});
