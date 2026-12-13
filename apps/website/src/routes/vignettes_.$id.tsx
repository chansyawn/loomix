import { withNameSearch } from "@/features/name-search/matcher";
import { listOriginPath } from "@/features/entry-relations/list-origin";
import { catalogSection, detailHead } from "@/features/site-seo/head";
import { m } from "@/paraglide/messages.js";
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
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { id, name, stars, terrain, size } = loaderData.entry;
    return detailHead(
      `/vignettes/${id}`,
      name,
      catalogSection(m.nav_vignettes()),
      m.readable_stars({ stars }),
      terrain,
      size,
      m.vignette_requirements(),
    );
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
