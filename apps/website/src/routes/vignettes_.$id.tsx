import { withNameSearch } from "@/features/name-search/matcher";
import { listOriginPath } from "@/features/entry-relations/list-origin";
import { unindexedPageHead } from "@/features/site-seo/head";
import { createFileRoute } from "@tanstack/react-router";
import { loadVignetteDetail } from "@/features/vignettes/data";
import { VignetteDetailPage } from "@/features/vignettes/detail-page";
import { vignettesItem, VignetteReturnLink } from "@/features/vignettes/navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import {
  VignetteDetailLoading,
  VignetteError,
  VignetteNotFound,
} from "@/features/vignettes/states";

export const Route = createFileRoute("/vignettes_/$id")({
  ssr: false,
  head: unindexedPageHead,
  staticData: {
    siteNavigation: {
      resolveOriginPath: listOriginPath,
      activePath: vignettesItem.to,
      ReturnLink: VignetteReturnLink,
    },
  },
  loader: async ({ params }) => {
    const entry = await withNameSearch(loadVignetteDetail(params.id));
    const navigation: DetailNavigationData = { title: entry.name };
    return { entry, navigation };
  },
  pendingComponent: VignetteDetailLoading,
  errorComponent: VignetteError,
  notFoundComponent: VignetteNotFound,
  component: VignetteRoute,
});

function VignetteRoute() {
  const { entry } = Route.useLoaderData();
  return <VignetteDetailPage key={entry.id} entry={entry} />;
}
