import { withNameSearch } from "@/features/name-search/matcher";
import { usePageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { createFileRoute } from "@tanstack/react-router";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { loadHairDyeingData } from "@/features/hair-dyeing/data";
import { DyeingPage } from "@/features/hair-dyeing/page";
import { DyeingLoading } from "@/features/hair-dyeing/layout";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/hair-dyeing")({
  head: ({ match }) => staticPageHead(match.fullPath),
  loader: () => withNameSearch(loadHairDyeingData()),
  pendingComponent: DyeingLoading,
  errorComponent: DyeingError,
  component: DyeingRoute,
});

function DyeingRoute() {
  return <DyeingPage data={usePageView(Route.useLoaderData())} />;
}

function DyeingError() {
  return <PageLoadError title={m.dye_error()} />;
}
