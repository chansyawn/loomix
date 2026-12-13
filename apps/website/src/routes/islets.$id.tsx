import { listOriginPath } from "@/features/entry-relations/list-origin";
import { m } from "@/paraglide/messages.js";
import { unindexedPageHead } from "@/features/site-seo/head";
import { Await, createFileRoute } from "@tanstack/react-router";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/layout";
import { isletDetailRequest } from "@/features/islets/data";
import { IsletDetailPage } from "@/features/islets/detail-page";
import { starseaItem, StarseaReturnLink } from "@/features/starsea/navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { StarseaError } from "@/features/starsea/states";
import { PageNotFound } from "@/features/wiki-pages/page-not-found";
import { Button } from "@/ui/components/button";

export const Route = createFileRoute("/islets/$id")({
  ssr: false,
  head: unindexedPageHead,
  staticData: {
    detailNavigation: {
      resolveOriginPath: listOriginPath,
      activePath: starseaItem.to,
      ReturnLink: StarseaReturnLink,
    },
  },
  beforeLoad: ({ params }) => ({ request: isletDetailRequest(params.id) }),
  loader: async ({ context }) => {
    const islet = await context.request.load();
    const navigation: DetailNavigationData = { title: islet.name };
    return { islet, navigation };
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
  const imageAspect = Route.useRouteContext({ select: (context) => context.request?.imageAspect });
  const status = <DetailPageLoading label={m.islet_loading()} imageAspect={null} />;
  if (!imageAspect) return status;
  return (
    <Await promise={imageAspect} fallback={status}>
      {(aspect) =>
        aspect ? <DetailPageLoading label={m.islet_loading()} imageAspect={aspect} /> : status
      }
    </Await>
  );
}

function IsletRoute() {
  const { islet } = Route.useLoaderData();
  return <IsletDetailPage key={islet.id} islet={islet} />;
}
