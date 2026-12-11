import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadDishes } from "@/features/omnidex/dishes/data";
import { DishesPage } from "@/features/omnidex/dishes/dishes-page";
import {
  compactDishesSearchMiddleware,
  dishesSearchSchema,
} from "@/features/omnidex/dishes/search";
import { DishesLoadError, DishesLoading } from "@/features/omnidex/dishes/states";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/dishes")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地烹饪与菜谱图鉴"),
      "按菜名搜索《星布谷地》的菜肴，浏览菜肴系列，打开详情查看烹饪配方和所需食材。",
    ),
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
        navigate({ search: update, replace, resetScroll: true })
      }
    />
  );
}

function DishesError() {
  const router = useRouter();
  return <DishesLoadError onRetry={() => void router.invalidate()} />;
}
