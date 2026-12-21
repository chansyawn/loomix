import { createFileRoute, notFound } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { detailId } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { loadConstruction } from "@/features/construction/data";
import { PatternDetail } from "@/features/construction/detail";
import { ListReturnLink } from "@/features/entry-relations/navigation";
import { listOriginPath } from "@/features/entry-relations/list-origin";
import { catalogSection, detailHead } from "@/features/site-seo/head";
import { PageLoadError, PageNotFound } from "@/features/wiki-pages/page-states";
import { PendingDetail } from "@/features/wiki-pages/detail-page/layout";
import { Button } from "@/ui/components/button";

export const Route = createFileRoute("/construction_/$kind/$id")({
  staticData: {
    siteNavigation: { activePath: "/construction", ReturnLink, resolveOriginPath: listOriginPath },
  },
  loader: async ({ params }) => {
    const id = detailId(params.id);
    const { kind } = params;
    if (id === null || (kind !== "road" && kind !== "decal-group")) throw notFound();
    const { data } = await loadConstruction();
    const pattern = data[kind === "road" ? "roads" : "decalGroups"].find(
      (entry) => entry.id === id && entry.unlockItemId === null,
    );
    if (!pattern) throw notFound();
    return { pattern, kind, navigation: { title: pattern.name } };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { pattern } = loaderData;
    return detailHead(
      `/construction/${pattern.view === "roads" ? "road" : "decal-group"}/${pattern.id}`,
      pattern.name,
      catalogSection(m.nav_construction()),
      pattern.decals.map((entry) => entry.name).join(m.list_separator()),
    );
  },
  component: PatternRoute,
  pendingComponent: () => <PendingDetail label={m.item_loading()} />,
  errorComponent: () => <PageLoadError title={m.item_load_error()} />,
  notFoundComponent: () => (
    <PageNotFound
      title={m.missing_omnidex_entry()}
      action={
        <Button variant="primary" nativeButton={false} render={<ReturnLink />}>
          {m.nav_construction()}
        </Button>
      }
    />
  ),
});
function ReturnLink(props: Omit<ComponentProps<"a">, "href">) {
  const view = Route.useMatch({
    shouldThrow: false,
    select: (match) => match.loaderData?.pattern.view,
  });
  return <ListReturnLink {...props} fallback={{ to: "/construction", search: { view } }} />;
}
function PatternRoute() {
  const { pattern } = Route.useLoaderData();
  return <PatternDetail key={`${pattern.view}-${pattern.id}`} pattern={pattern} />;
}
