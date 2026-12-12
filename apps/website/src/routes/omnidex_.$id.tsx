import { m } from "@/paraglide/messages.js";
import { unindexedPageHead } from "@/features/site-seo/head";
import { Await, createFileRoute, useRouter } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { OmnidexEntryPage } from "@/features/omnidex/entry-detail/omnidex-entry-page";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/detail-page";
import { PageNotFound } from "@/features/wiki-pages/page-not-found";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { OmnidexReturnLink } from "@/features/omnidex/navigation";
import { omnidexOriginPath } from "@/features/omnidex/entry-location";
import { omnidexItem } from "@/features/omnidex/list-navigation";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { Button } from "@/ui/components/button";
import { prepareOmnidexEntry } from "@/features/omnidex/entry-detail/entry-request";

export const Route = createFileRoute("/omnidex_/$id")({
  ssr: false,
  head: unindexedPageHead,
  staticData: {
    detailNavigation: {
      activePath: omnidexItem.to,
      ReturnLink: EntryReturnLink,
      resolveOriginPath: omnidexOriginPath,
    },
  },
  beforeLoad: ({ params }) => prepareOmnidexEntry(params.id),
  loader: async ({ context, params }) => {
    const detail = await (context.request ?? prepareOmnidexEntry(params.id).request);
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
  return <OmnidexEntryPage key={detail.entry.id} {...detail} />;
}
function DetailError() {
  const router = useRouter();
  return <ListLoadError title={m.item_load_error()} onRetry={() => void router.invalidate()} />;
}
