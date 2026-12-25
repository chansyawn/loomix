import { createFileRoute } from "@tanstack/react-router";
import type { GuideView } from "@loomix/schema/website-resources";
import { GuidePage, GuideLoading } from "@/features/life-guide/page";
import { guideSearchMiddleware, guideSearchSchema } from "@/features/life-guide/search";
import { loadPageView, usePageView } from "@/features/resources/page-view";
import { staticPageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { m } from "@/paraglide/messages.js";

export const Route = createFileRoute("/life-guide")({
  validateSearch: guideSearchSchema,
  search: { middlewares: [guideSearchMiddleware] },
  head: ({ match }) => staticPageHead(match.fullPath),
  loader: () => loadPageView<GuideView>("life-guide/index"),
  pendingComponent: GuideLoading,
  errorComponent: () => <PageLoadError title={m.life_guide_error()} />,
  component: LifeGuideRoute,
});

function LifeGuideRoute() {
  const navigate = Route.useNavigate();
  return (
    <GuidePage
      data={usePageView(Route.useLoaderData())}
      search={Route.useSearch()}
      onChange={(search, replace = false) => void navigate({ search, replace, resetScroll: false })}
    />
  );
}
