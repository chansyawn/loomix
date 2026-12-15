import { withNameSearch } from "@/features/name-search/matcher";
import { usePageView, type PageView } from "@/features/resources/page-view";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadDishes, type DishesTab } from "@/features/dishes/data";
import { DishesPage } from "@/features/dishes/page";
import { dishesSearchMiddleware, dishesSearchSchema } from "@/features/dishes/search";
import { DishesLoadError, DishesLoading } from "@/features/dishes/states";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/dishes")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: dishesSearchSchema,
  search: { middlewares: [dishesSearchMiddleware] },
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: ({ deps }: { deps: unknown }): Promise<PageView<DishesTab>> =>
    withNameSearch(loadDishes(dishesSearchSchema.parse(deps).view)),
  pendingComponent: DishesLoading,
  errorComponent: DishesLoadError,
  component: DishesRoute,
});

function DishesRoute() {
  const data = usePageView(Route.useLoaderData());
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <DishesPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: shouldResetListScroll() })
      }
    />
  );
}
