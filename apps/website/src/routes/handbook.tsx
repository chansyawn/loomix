import { createFileRoute } from "@tanstack/react-router";
import type { GatheringGroup, GuideView, HangoutRewards } from "@loomix/schema/website-resources";
import { HandbookPage, HandbookLoading } from "@/features/handbook/page";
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
      loadPageView<GatheringGroup[]>("handbook/gathering"),
      loadPageView<HangoutRewards>("handbook/hangouts"),
      loadPageView<GuideView>("handbook/guide"),
    ]),
  pendingComponent: HandbookLoading,
  errorComponent: () => <PageLoadError title={m.handbook_error()} />,
  component: HandbookRoute,
});

function HandbookRoute() {
  const navigate = Route.useNavigate();
  const [gathering, hangouts, guide] = Route.useLoaderData();
  return (
    <HandbookPage
      gathering={usePageView(gathering)}
      hangouts={usePageView(hangouts)}
      guide={usePageView(guide)}
      search={Route.useSearch()}
      onChange={(search, options) =>
        void navigate({ search, ...options, resetScroll: false, hashScrollIntoView: false })
      }
    />
  );
}
