import { createFileRoute, notFound } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { detailId } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { loadConstruction } from "@/features/construction/data";
import { PatternDetail } from "@/features/construction/detail";
import { patternImageAspect } from "@/features/construction/image-aspect";
import { ListReturnLink } from "@/features/entry-relations/navigation";
import { listOriginPath } from "@/features/entry-relations/list-origin";
import { catalogSection, detailHead } from "@/features/site-seo/head";
import { PageLoadError, PageNotFound } from "@/features/wiki-pages/page-states";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/layout";
import { Button } from "@/ui/components/button";

function patternRoute(kind: string) {
  if (kind !== "road" && kind !== "decal-group") throw notFound();
  return { kind, view: kind === "road" ? "roads" : "decalGroups" } as const;
}

export const Route = createFileRoute("/construction_/$kind/$id")({
  staticData: {
    siteNavigation: { activePath: "/construction", ReturnLink, resolveOriginPath: listOriginPath },
  },
  loader: async ({ params }) => {
    const id = detailId(params.id);
    if (id === null) throw notFound();
    const { kind, view } = patternRoute(params.kind);
    const { data } = await loadConstruction();
    const pattern = data[view].find((entry) => entry.id === id && entry.unlockItemId === null);
    if (!pattern) throw notFound();
    return { pattern, kind, navigation: { title: pattern.name } };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { pattern, kind } = loaderData;
    return detailHead(
      `/construction/${kind}/${pattern.id}`,
      pattern.name,
      catalogSection(m.nav_construction()),
      pattern.decals.map((entry) => entry.name).join(m.list_separator()),
    );
  },
  component: PatternRoute,
  pendingComponent: PatternLoading,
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
function PatternLoading() {
  const view = Route.useMatch({ select: ({ params }) => patternRoute(params.kind).view });
  return <DetailPageLoading label={m.item_loading()} imageAspect={patternImageAspect(view)} />;
}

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
