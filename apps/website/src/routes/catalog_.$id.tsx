import { Await, createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { parseCatalog } from "@loomix/schema/catalog";
import { loadCatalogOverview } from "@/features/omnidex-loader";
import { entryOverview } from "@/features/omnidex/entry-overview";
import { parseCatalogEntryId, catalogEntryDetail } from "@/features/omnidex/catalog-entry-detail";
import { catalogDetailImageAspect } from "@/features/omnidex/category";
import { CatalogEntryPage } from "@/features/omnidex/catalog-entry-page";
import { DetailPageLoading } from "@/features/detail-page/detail-page";
import { PageNotFound } from "@/features/layout/page-not-found";
import { ListLoadError } from "@/features/list-page/states";
import { OmnidexReturnLink } from "@/features/omnidex/navigation";
import { createResourceReader } from "@/infrastructure/resources";
import { readOutfitNeighbor } from "@/features/neighbor-outfit/detail";
import { catalogGameplayUses } from "@/features/omnidex/gameplay-uses-model";
import { itemRelationReaders } from "@/features/omnidex/item-relations";
import { hairstylePalette, readHairDyeingData } from "@/features/dress-up/hair-dyeing";
import { isToolSkin } from "@/features/dress-up/tool-skin";
import { Button } from "@/ui/components/button";
export const Route = createFileRoute("/catalog_/$id")({
  ssr: false,
  beforeLoad: ({ params }) => {
    const request = catalogEntryRequest(params.id);
    const { id, catalogDocument } = request;
    const imageAspect = catalogDocument.then(
      ({ items, collections }) => {
        const entry =
          items.find((item) => item.id === id) ??
          collections.find((collection) => collection.id === id);
        return entry ? catalogDetailImageAspect(entry) : null;
      },
      () => null,
    );
    return { request, imageAspect };
  },
  loader: async ({ context, params }) => {
    const { id, load, catalogDocument } = context.request ?? catalogEntryRequest(params.id);
    const data = await loadCatalogOverview(load, catalogDocument);
    const row = data.byId.get(id);
    if (!row) throw notFound();
    const { record } = row;
    const neighborId =
      "kind" in record && record.kind === "neighborOutfit" ? record.neighborId : null;
    const model = catalogEntryDetail(data, id);
    const overview = entryOverview(data, row);
    if (!("kind" in record)) return { record: row, model, overview };
    return {
      record: row,
      model,
      overview,
      defaultReturnLocation: isToolSkin(record)
        ? ({ to: "/dress-up", search: { view: "toolSkins" } } as const)
        : undefined,
      readOwner:
        neighborId === null ? undefined : () => readOutfitNeighbor(load, neighborId, data.image),
      quotes: data.view.purchaseQuotes.get(id),
      uses: catalogGameplayUses(data, id),
      relations: itemRelationReaders(load, data, record),
      readHairDyeing:
        record.kind === "appearance" && record.category === "发型"
          ? async () =>
              hairstylePalette(
                await readHairDyeingData(load),
                id,
                data.image,
                data.view.ingredientItemsById,
              )
          : undefined,
    };
  },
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
function catalogEntryRequest(entryId: string) {
  const id = parseCatalogEntryId(entryId);
  if (id === null) throw notFound();
  const load = createResourceReader();
  return { id, load, catalogDocument: load("catalog", parseCatalog) };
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
  const { record, model, overview, uses, quotes, readOwner, relations, readHairDyeing } =
    Route.useLoaderData();
  return (
    <CatalogEntryPage
      key={record.id}
      record={record}
      model={model}
      overview={overview}
      readOwner={readOwner}
      quotes={quotes}
      uses={uses}
      relations={relations}
      readHairDyeing={readHairDyeing}
    />
  );
}
function DetailError() {
  const router = useRouter();
  return <ListLoadError title="物品详情暂时无法加载" onRetry={() => void router.invalidate()} />;
}
