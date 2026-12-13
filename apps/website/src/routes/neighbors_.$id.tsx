import { withNameSearch } from "@/features/name-search/matcher";
import { listOriginPath } from "@/features/entry-relations/list-origin";
import { catalogSection, detailHead } from "@/features/site-seo/head";
import { m } from "@/paraglide/messages.js";
import { createFileRoute } from "@tanstack/react-router";
import { loadNeighborDetail } from "@/features/neighbors/detail";
import { NeighborDetailPage } from "@/features/neighbors/detail-page";
import { neighborsItem, NeighborsReturnLink } from "@/features/neighbors/navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import {
  NeighborDetailLoading,
  NeighborsError,
  NeighborNotFound,
} from "@/features/neighbors/states";

export const Route = createFileRoute("/neighbors_/$id")({
  staticData: {
    siteNavigation: {
      resolveOriginPath: listOriginPath,
      activePath: neighborsItem.to,
      ReturnLink: NeighborsReturnLink,
    },
  },
  loader: async ({ params }) => {
    const detail = await withNameSearch(loadNeighborDetail(params.id));
    const navigation: DetailNavigationData = { title: detail.neighbor.name };
    return { detail, navigation };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { id, name, profile, stars } = loaderData.detail.neighbor;
    return detailHead(
      `/neighbors/${id}`,
      name,
      catalogSection(m.nav_neighbors()),
      profile.birthday && m.with_detail({ label: m.birthday(), detail: profile.birthday }),
      stars.map((star) => star.name).join(m.list_separator()),
      m.neighbor_preferences(),
      m.bond(),
    );
  },
  pendingComponent: NeighborDetailLoading,
  errorComponent: NeighborsError,
  notFoundComponent: NeighborNotFound,
  component: NeighborRoute,
});
function NeighborRoute() {
  const { detail } = Route.useLoaderData();
  return <NeighborDetailPage key={detail.neighbor.id} {...detail} />;
}
