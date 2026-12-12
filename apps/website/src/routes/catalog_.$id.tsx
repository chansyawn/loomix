import { m } from "@/paraglide/messages.js";
import { unindexedPageHead } from "@/features/site-seo/head";
import { Await, createFileRoute, useRouter } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { CatalogEntryPage } from "@/features/omnidex/entry-detail/catalog-entry-page";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/detail-page";
import { PageNotFound } from "@/features/wiki-pages/page-not-found";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { OmnidexReturnLink } from "@/features/omnidex/navigation";
import { omnidexOriginPath } from "@/features/omnidex/entry-location";
import { catalogItem } from "@/features/omnidex/list-navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { Button } from "@/ui/components/button";
import { prepareCatalogEntry } from "@/features/omnidex/entry-detail/entry-request";

export const Route = createFileRoute("/catalog_/$id")({
  ssr: false,
  head: unindexedPageHead,
  staticData: {
    detailNavigation: {
      activePath: catalogItem.to,
      ReturnLink: CatalogReturnLink,
      resolveOriginPath: omnidexOriginPath,
    },
  },
  beforeLoad: ({ params }) => prepareCatalogEntry(params.id),
  loader: async ({ context, params }) => {
    const detail = await (context.request ?? prepareCatalogEntry(params.id).request);
    const navigation: DetailNavigationData = {
      title: detail.entry.name,
      activePath: detail.defaultReturnLocation?.to,
    };
    return { detail, navigation };
  },
  pendingComponent: DetailPending,
  errorComponent: DetailError,
  notFoundComponent: () => (
    <PageNotFound
      title={m.missing_catalog_item()}
      action={
        <Button nativeButton={false} render={<CatalogReturnLink />}>
          {m.back_to_catalog()}
        </Button>
      }
    />
  ),
  component: DetailRoute,
});

function CatalogReturnLink(props: Omit<ComponentProps<"a">, "href">) {
  const fallback = Route.useMatch({
    shouldThrow: false,
    select: (match) => match.loaderData?.detail.defaultReturnLocation,
  });
  return <OmnidexReturnLink {...props} fallback={fallback} />;
}

function DetailPending() {
  const imageAspect = Route.useRouteContext({ select: (context) => context.imageAspect });
  const status = (
    <p role="status" className="sr-only">
      {m.item_loading()}
    </p>
  );
  if (!imageAspect) return status;
  return (
    <Await promise={imageAspect} fallback={status}>
      {(aspect) =>
        aspect ? <DetailPageLoading label={m.item_loading()} imageAspect={aspect} /> : status
      }
    </Await>
  );
}
function DetailRoute() {
  const { detail } = Route.useLoaderData();
  return <CatalogEntryPage key={detail.entry.id} {...detail} />;
}
function DetailError() {
  const router = useRouter();
  return <ListLoadError title={m.item_load_error()} onRetry={() => void router.invalidate()} />;
}
