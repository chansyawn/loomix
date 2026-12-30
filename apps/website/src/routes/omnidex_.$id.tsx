import { hintLabels } from "@/features/omnidex/acquisition-hints";
import { m } from "@/paraglide/messages.js";
import { catalogSection, detailHead } from "@/features/site-seo/head";
import { stockCategoryLabel } from "@/features/plants/stock-category";
import type { OmnidexDetailDocument } from "@/features/omnidex/entry-detail/document";
import { categoryNames } from "@/features/omnidex/category";
import { collectionLabels } from "@/features/omnidex/collection-labels";
import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { OmnidexEntryPage } from "@/features/omnidex/entry-detail/page";
import { PendingDetail } from "@/features/wiki-pages/detail-page/layout";
import { PageLoadError, PageNotFound } from "@/features/wiki-pages/page-states";
import { ListReturnLink } from "@/features/entry-relations/navigation";
import { listOriginPath } from "@/features/entry-relations/list-origin";
import { omnidexItem } from "@/features/omnidex/list-navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { Button } from "@/ui/components/button";
import { prepareOmnidexEntry } from "@/features/omnidex/entry-detail/load";

function entrySection({ entry, model }: OmnidexDetailDocument) {
  if (entry.memberKind) return collectionLabels[entry.memberKind].name;
  if (
    model.category === "plants" &&
    (model.detail.kind === "growthStage" || model.detail.kind === "harvestablePlant")
  ) {
    return stockCategoryLabel(model.detail.record.stockCategory);
  }
  return catalogSection(categoryNames[entry.category]);
}

export const Route = createFileRoute("/omnidex_/$id")({
  staticData: {
    siteNavigation: {
      activePath: omnidexItem.to,
      ReturnLink: EntryReturnLink,
      resolveOriginPath: listOriginPath,
    },
  },
  beforeLoad: ({ params }) => ({
    pending: import.meta.env.SSR ? undefined : prepareOmnidexEntry(params.id),
  }),
  loader: async ({ context, params }) => {
    const detail = await (context.pending ?? prepareOmnidexEntry(params.id)).request;
    const navigation: DetailNavigationData = {
      title: detail.entry.name,
      activePath: detail.defaultReturnLocation?.to,
    };
    return { detail, navigation };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { entry, model } = loaderData.detail;
    const label = entrySection(loaderData.detail);
    const members =
      "kind" in model.detail && model.detail.kind === "series"
        ? model.detail.items
            ?.slice(0, 6)
            .map((item) => item.name)
            .join(m.list_separator())
        : undefined;
    const summary =
      entry.description ||
      hintLabels(entry.acquisitionHints).join(m.list_separator()) ||
      members ||
      (entry.initiallyAvailable ? m.initially_available() : label);
    return detailHead(`/omnidex/${entry.id}`, entry.name, label, summary);
  },
  pendingComponent: DetailPending,
  errorComponent: DetailError,
  notFoundComponent: () => (
    <PageNotFound
      title={m.missing_omnidex_entry()}
      action={
        <Button variant="primary" nativeButton={false} render={<EntryReturnLink />}>
          {m.back_to_omnidex()}
        </Button>
      }
    />
  ),
  component: DetailRoute,
});

function EntryReturnLink(props: Omit<ComponentProps<"a">, "href">) {
  const fallback = Route.useMatch({
    shouldThrow: false,
    select: (match) => match.loaderData?.detail.defaultReturnLocation,
  });
  return <ListReturnLink {...props} fallback={fallback} />;
}

function DetailPending() {
  const imageAspect = Route.useRouteContext({ select: (context) => context.pending?.imageAspect });
  return <PendingDetail label={m.item_loading()} imageAspect={imageAspect} />;
}
function DetailRoute() {
  const { detail } = Route.useLoaderData();
  return <OmnidexEntryPage key={detail.entry.id} {...detail} />;
}
function DetailError() {
  return <PageLoadError title={m.item_load_error()} />;
}
