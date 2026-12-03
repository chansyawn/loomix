import { createFileRoute } from "@tanstack/react-router";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/detail-page";
import { loadStarseaDetail } from "@/features/starsea/data";
import { StarseaDetailPage } from "@/features/starsea/detail-page";
import { starseaItem, StarseaReturnLink } from "@/features/starsea/navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { StarseaError, StarseaNotFound } from "@/features/starsea/states";

export const Route = createFileRoute("/starsea_/islets/$id")({
  ssr: false,
  staticData: {
    detailNavigation: { activePath: starseaItem.to, ReturnLink: StarseaReturnLink },
  },
  loader: async ({ params }) => {
    const islet = await loadStarseaDetail(params.id);
    const navigation: DetailNavigationData = { title: islet.name };
    return { islet, navigation };
  },
  pendingComponent: StarseaDetailLoading,
  errorComponent: StarseaError,
  notFoundComponent: StarseaNotFound,
  component: StarseaRoute,
});

function StarseaDetailLoading() {
  return <DetailPageLoading label="正在加载星屿资料" imageAspect="aspect-video" />;
}

function StarseaRoute() {
  const { islet } = Route.useLoaderData();
  return <StarseaDetailPage key={islet.id} islet={islet} />;
}
