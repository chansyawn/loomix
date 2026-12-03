import { Await, createFileRoute, useRouter } from "@tanstack/react-router";
import { CatalogEntryPage } from "@/features/omnidex/entry-detail/catalog-entry-page";
import { DetailPageLoading } from "@/ui/detail-page/detail-page";
import { PageNotFound } from "@/ui/page-not-found";
import { ListLoadError } from "@/ui/list-page/states";
import { OmnidexReturnLink } from "@/features/omnidex/navigation";
import { Button } from "@/ui/components/button";
import {
  loadCatalogEntry,
  prepareCatalogEntry,
} from "@/features/omnidex/entry-detail/entry-request";

export const Route = createFileRoute("/catalog_/$id")({
  ssr: false,
  beforeLoad: ({ params }) => prepareCatalogEntry(params.id),
  loader: ({ context, params }) =>
    loadCatalogEntry(context.request ?? prepareCatalogEntry(params.id).request),
  pendingComponent: DetailPending,
  errorComponent: DetailError,
  notFoundComponent: () => (
    <PageNotFound
      title="未找到已收录物品"
      action={
        <Button nativeButton={false} render={<OmnidexReturnLink />}>
          返回图鉴列表
        </Button>
      }
    />
  ),
  component: DetailRoute,
});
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
  const entry = Route.useLoaderData();
  return <CatalogEntryPage key={entry.record.id} {...entry} />;
}
function DetailError() {
  const router = useRouter();
  return <ListLoadError title="物品详情暂时无法加载" onRetry={() => void router.invalidate()} />;
}
