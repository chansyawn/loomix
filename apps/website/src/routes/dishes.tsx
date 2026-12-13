import { m } from "@/paraglide/messages.js";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadDishes } from "@/features/dishes/data";
import { DishesPage } from "@/features/dishes/dishes-page";
import { compactDishesSearchMiddleware, dishesSearchSchema } from "@/features/dishes/search";
import { DishesLoadError, DishesLoading } from "@/features/dishes/states";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/dishes")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_dishes(), m.seo_dishes()),
  validateSearch: dishesSearchSchema,
  search: { middlewares: [compactDishesSearchMiddleware] },
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: ({ deps }: { deps: unknown }): ReturnType<typeof loadDishes> =>
    loadDishes(dishesSearchSchema.parse(deps).view),
  pendingComponent: DishesLoading,
  errorComponent: DishesError,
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
        navigate({ search: update, replace, resetScroll: shouldResetListScroll(search.layout) })
      }
    />
  );
}

function DishesError() {
  const router = useRouter();
  return <DishesLoadError onRetry={() => void router.invalidate()} />;
}
