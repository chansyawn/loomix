import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadDishes } from "@/features/dishes/data";
import { ConceptIcons } from "@/features/omnidex/concept-icon";
import { DishesPage } from "@/features/dishes/dishes-page";
import { compactDishesSearchMiddleware, dishesSearchSchema } from "@/features/dishes/search";
import { DishesLoadError, DishesLoading } from "@/features/dishes/states";

export const Route = createFileRoute("/dishes")({
  ssr: false,
  validateSearch: dishesSearchSchema,
  search: { middlewares: [compactDishesSearchMiddleware] },
  loader: () => loadDishes(),
  pendingComponent: DishesLoading,
  errorComponent: DishesError,
  component: DishesRoute,
});

function DishesRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <ConceptIcons value={data.conceptIcons}>
      <DishesPage
        data={data}
        search={search}
        onSearchChange={(update, replace = false) =>
          navigate({ search: update, replace, resetScroll: true })
        }
      />
    </ConceptIcons>
  );
}

function DishesError() {
  const router = useRouter();
  return <DishesLoadError onRetry={() => void router.invalidate()} />;
}
