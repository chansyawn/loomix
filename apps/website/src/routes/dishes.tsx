import { withNameSearch } from "@/features/name-search/matcher";
import { m } from "@/paraglide/messages.js";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadDishes } from "@/features/dishes/data";
import { DishesPage } from "@/features/dishes/dishes-page";
import { dishesSearchMiddleware, dishesSearchSchema } from "@/features/dishes/search";
import { DishesLoadError, DishesLoading } from "@/features/dishes/states";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/dishes")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_dishes(), m.seo_dishes()),
  validateSearch: dishesSearchSchema,
  search: { middlewares: [dishesSearchMiddleware] },
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: ({ deps }: { deps: unknown }): ReturnType<typeof loadDishes> =>
    withNameSearch(loadDishes(dishesSearchSchema.parse(deps).view)),
  pendingComponent: DishesLoading,
  errorComponent: DishesLoadError,
  component: DishesRoute,
});

function DishesRoute() {
  const data = Route.useLoaderData();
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
