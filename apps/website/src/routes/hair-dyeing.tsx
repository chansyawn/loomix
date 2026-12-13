import { withNameSearch } from "@/features/name-search/matcher";
import { m } from "@/paraglide/messages.js";
import { createFileRoute } from "@tanstack/react-router";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { loadHairDyeingData } from "@/features/hair-dyeing/data";
import { DyeingPage } from "@/features/hair-dyeing/page";
import { DyeingLoading } from "@/features/hair-dyeing/layout";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/hair-dyeing")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_hair_dyeing(), m.seo_hair_dyeing()),
  loader: () => withNameSearch(loadHairDyeingData()),
  pendingComponent: DyeingLoading,
  errorComponent: DyeingError,
  component: DyeingRoute,
});

function DyeingRoute() {
  return <DyeingPage data={Route.useLoaderData()} />;
}

function DyeingError() {
  return <PageLoadError title={m.dye_error()} />;
}
