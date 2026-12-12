import { m } from "@/paraglide/messages.js";
import { unindexedPageHead } from "@/features/site-seo/head";
import { Await, createFileRoute } from "@tanstack/react-router";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/detail-page";
import { starseaDetailRequest } from "@/features/starsea/data";
import { StarseaDetailPage } from "@/features/starsea/detail-page";
import { starseaItem, StarseaReturnLink } from "@/features/starsea/navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { StarseaError, StarseaNotFound } from "@/features/starsea/states";

export const Route = createFileRoute("/starsea_/islets/$id")({
  ssr: false,
  head: unindexedPageHead,
  staticData: {
    detailNavigation: { activePath: starseaItem.to, ReturnLink: StarseaReturnLink },
  },
  beforeLoad: ({ params }) => ({ request: starseaDetailRequest(params.id) }),
  loader: async ({ context }) => {
    const islet = await context.request.load();
    const navigation: DetailNavigationData = { title: islet.name };
    return { islet, navigation };
  },
  pendingComponent: StarseaDetailLoading,
  errorComponent: StarseaError,
  notFoundComponent: StarseaNotFound,
  component: StarseaRoute,
});

function StarseaDetailLoading() {
  const imageAspect = Route.useRouteContext({ select: (context) => context.request?.imageAspect });
  const status = (
    <p role="status" className="sr-only">
      {m.islet_loading()}
    </p>
  );
  if (!imageAspect) return status;
  return (
    <Await promise={imageAspect} fallback={status}>
      {(aspect) =>
        aspect ? <DetailPageLoading label={m.islet_loading()} imageAspect={aspect} /> : status
      }
    </Await>
  );
}

function StarseaRoute() {
  const { islet } = Route.useLoaderData();
  return <StarseaDetailPage key={islet.id} islet={islet} />;
}
