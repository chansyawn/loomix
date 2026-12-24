import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/features/home/page";
import { loadBirthdays } from "@/features/neighbors/birthdays";
import { resourcePublication } from "@/features/site-info/site-notice";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/")({
  loader: async () => ({
    publication: resourcePublication(),
    birthdays: await loadBirthdays().catch(() => null),
    now: Date.now(),
  }),
  head: ({ match }) => staticPageHead(match.fullPath),
  component: HomePage,
});
