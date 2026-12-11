import { createFileRoute, useRouter } from "@tanstack/react-router";

import { loadDressUp } from "@/features/omnidex/dress-up/data";
import { DressUpPage } from "@/features/omnidex/dress-up/dress-up-page";
import {
  dressUpSearchSchema,
  compactDressUpSearchMiddleware,
} from "@/features/omnidex/dress-up/search";
import { DressUpLoading, DressUpLoadError } from "@/features/omnidex/dress-up/states";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/dress-up")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地装扮图鉴"),
      "浏览《星布谷地》的穿搭、套装、外观、友邻装扮和工具皮肤，按类别筛选或搜索名称，查看搭配及物品资料。",
    ),
  validateSearch: dressUpSearchSchema,
  search: { middlewares: [compactDressUpSearchMiddleware] },
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: ({ deps }: { deps: unknown }): ReturnType<typeof loadDressUp> =>
    loadDressUp(dressUpSearchSchema.parse(deps).view),
  pendingComponent: DressUpLoading,
  errorComponent: DressUpError,
  component: DressUpRoute,
});

function DressUpRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <DressUpPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: true })
      }
    />
  );
}

function DressUpError() {
  const router = useRouter();
  return <DressUpLoadError onRetry={() => void router.invalidate()} />;
}
