import { createFileRoute } from "@tanstack/react-router";
import { loadNeighbors } from "@/features/neighbors/data";
import { NeighborsPage } from "@/features/neighbors/list-page";
import { neighborsSearchMiddleware, neighborsSearchSchema } from "@/features/neighbors/search";
import { NeighborsLoading, NeighborsError } from "@/features/neighbors/states";
import { formatPageTitle, pageHead } from "@/infrastructure/seo/head";

export const Route = createFileRoute("/neighbors")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地友邻图鉴"),
      "按星系浏览《星布谷地》的友邻，打开角色资料查看生日、喜好、房屋升级和亲密度条件。",
    ),
  validateSearch: neighborsSearchSchema,
  search: { middlewares: [neighborsSearchMiddleware] },
  loader: () => loadNeighbors(),
  pendingComponent: NeighborsLoading,
  errorComponent: NeighborsError,
  component: NeighborsRoute,
});
function NeighborsRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <NeighborsPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: false })
      }
    />
  );
}
