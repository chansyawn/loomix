import { withNameSearch } from "@/features/name-search/matcher";
import { listOriginPath } from "@/features/entry-relations/list-origin";
import { m } from "@/paraglide/messages.js";
import { catalogSection, detailHead } from "@/features/site-seo/head";
import { createFileRoute } from "@tanstack/react-router";
import { PendingDetail } from "@/features/wiki-pages/detail-page/layout";
import { isletDetailRequest } from "@/features/islets/data";
import { IsletDetailPage } from "@/features/islets/detail-page";
import { starseaItem, StarseaReturnLink } from "@/features/starsea/navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { StarseaError } from "@/features/starsea/states";
import { PageNotFound } from "@/features/wiki-pages/page-states";
import { Button } from "@/ui/components/button";

export const Route = createFileRoute("/islets/$id")({
  staticData: {
    siteNavigation: {
      resolveOriginPath: listOriginPath,
      activePath: starseaItem.to,
      ReturnLink: StarseaReturnLink,
    },
  },
  beforeLoad: ({ params }) => ({
    pending: import.meta.env.SSR ? undefined : isletDetailRequest(params.id),
  }),
  loader: async ({ context, params }) => {
    const islet = await withNameSearch((context.pending ?? isletDetailRequest(params.id)).request);
    const navigation: DetailNavigationData = { title: islet.name };
    return { islet, navigation };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { id, name, regions, specialties } = loaderData.islet;
    return detailHead(
      `/islets/${id}`,
      name,
      catalogSection(m.search_islet()),
      regions.map((region) => region.name).join(m.list_separator()),
      specialties?.length
        ? m.with_detail({
            label: m.islet_specialties(),
            detail: specialties.map((item) => item.name).join(m.list_separator()),
          })
        : undefined,
    );
  },
  pendingComponent: IsletDetailLoading,
  errorComponent: StarseaError,
  notFoundComponent: IsletNotFound,
  component: IsletRoute,
});

function IsletNotFound() {
  return (
    <PageNotFound
      title={m.islet_missing()}
      action={
        <Button nativeButton={false} render={<StarseaReturnLink />}>
          {m.back_to_starsea()}
        </Button>
      }
    />
  );
}

function IsletDetailLoading() {
  const imageAspect = Route.useRouteContext({ select: (context) => context.pending?.imageAspect });
  return <PendingDetail label={m.islet_loading()} imageAspect={imageAspect} />;
}

function IsletRoute() {
  const { islet } = Route.useLoaderData();
  return <IsletDetailPage key={islet.id} islet={islet} />;
}
