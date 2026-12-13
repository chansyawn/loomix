import { withNameSearch } from "@/features/name-search/matcher";
import { m } from "@/paraglide/messages.js";
import { unindexedPageHead } from "@/features/site-seo/head";
import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { OmnidexEntryPage } from "@/features/omnidex/entry-detail/omnidex-entry-page";
import { PendingDetail } from "@/features/wiki-pages/detail-page/layout";
import { PageLoadError, PageNotFound } from "@/features/wiki-pages/page-states";
import { ListReturnLink } from "@/features/entry-relations/navigation";
import { listOriginPath } from "@/features/entry-relations/list-origin";
import { omnidexItem } from "@/features/omnidex/list-navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { Button } from "@/ui/components/button";
import { prepareOmnidexEntry } from "@/features/omnidex/entry-detail/entry-request";

export const Route = createFileRoute("/omnidex_/$id")({
  ssr: false,
  head: unindexedPageHead,
  staticData: {
    siteNavigation: {
      activePath: omnidexItem.to,
      ReturnLink: EntryReturnLink,
      resolveOriginPath: listOriginPath,
    },
  },
  beforeLoad: ({ params }) => prepareOmnidexEntry(params.id),
  loader: async ({ context, params }) => {
    const detail = await withNameSearch(context.request ?? prepareOmnidexEntry(params.id).request);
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
      title={m.missing_omnidex_entry()}
      action={
        <Button nativeButton={false} render={<EntryReturnLink />}>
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
  const imageAspect = Route.useRouteContext({ select: (context) => context.imageAspect });
  return <PendingDetail label={m.item_loading()} imageAspect={imageAspect} />;
}
function DetailRoute() {
  const { detail } = Route.useLoaderData();
  return <OmnidexEntryPage key={detail.entry.id} {...detail} />;
}
function DetailError() {
  return <PageLoadError title={m.item_load_error()} />;
}
