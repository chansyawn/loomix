import { createFileRoute } from "@tanstack/react-router";
import type { ActivitiesView, GuideView } from "@loomix/schema/website-resources";
import { HandbookLoading } from "@/features/handbook/layout";
import { HandbookPage } from "@/features/handbook/page";
import { handbookSearchMiddleware, handbookSearchSchema } from "@/features/handbook/search";
import { loadPageView, usePageView } from "@/features/resources/page-view";
import { staticPageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { m } from "@/paraglide/messages.js";

export const Route = createFileRoute("/handbook")({
  validateSearch: handbookSearchSchema,
  search: { middlewares: [handbookSearchMiddleware] },
  head: ({ match }) => staticPageHead(match.fullPath),
  loader: () =>
    Promise.all([
      loadPageView<ActivitiesView>("handbook/activities"),
      loadPageView<GuideView>("handbook/guide"),
    ]),
  pendingComponent: HandbookLoading,
  errorComponent: () => <PageLoadError title={m.handbook_error()} />,
  component: HandbookRoute,
});

function HandbookRoute() {
  const navigate = Route.useNavigate();
  const [activities, guide] = Route.useLoaderData();
  return (
    <HandbookPage
      activities={usePageView(activities)}
      guide={usePageView(guide)}
      search={Route.useSearch()}
      onChange={(search, options) =>
        void navigate({ search, ...options, resetScroll: false, hashScrollIntoView: false })
      }
    />
  );
}
