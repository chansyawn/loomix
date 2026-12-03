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
import {
  loadCatalogEntry,
  prepareCatalogEntry,
} from "@/features/omnidex/entry-detail/entry-request";

export const Route = createFileRoute("/catalog_/$id")({
  ssr: false,
  staticData: {
    detailNavigation: {
      activePath: catalogItem.to,
      ReturnLink: CatalogReturnLink,
      resolveOriginPath: omnidexOriginPath,
    },
  },
  beforeLoad: ({ params }) => prepareCatalogEntry(params.id),
  loader: async ({ context, params }) => {
    const entry = await loadCatalogEntry(context.request ?? prepareCatalogEntry(params.id).request);
    const navigation: DetailNavigationData = {
      title: entry.record.name,
      activePath: entry.defaultReturnLocation?.to,
    };
    return { entry, navigation };
  },
  pendingComponent: DetailPending,
  errorComponent: DetailError,
  notFoundComponent: () => (
    <PageNotFound
      title="未找到已收录物品"
      action={
        <Button nativeButton={false} render={<CatalogReturnLink />}>
          返回图鉴列表
        </Button>
      }
    />
  ),
  component: DetailRoute,
});

function CatalogReturnLink(props: Omit<ComponentProps<"a">, "href">) {
  const fallback = Route.useMatch({
    shouldThrow: false,
    select: (match) => match.loaderData?.entry.defaultReturnLocation,
  });
  return <OmnidexReturnLink {...props} fallback={fallback} />;
}

function DetailPending() {
  const imageAspect = Route.useRouteContext({ select: (context) => context.imageAspect });
  const status = (
    <p role="status" className="sr-only">
      正在加载物品详情
    </p>
  );
  if (!imageAspect) return status;
  return (
    <Await promise={imageAspect} fallback={status}>
      {(aspect) =>
        aspect ? <DetailPageLoading label="正在加载物品详情" imageAspect={aspect} /> : status
      }
    </Await>
  );
}
function DetailRoute() {
  const { entry } = Route.useLoaderData();
  return <CatalogEntryPage key={entry.record.id} {...entry} />;
}
function DetailError() {
  const router = useRouter();
  return <ListLoadError title="物品详情暂时无法加载" onRetry={() => void router.invalidate()} />;
}
