import { createFileRoute, useRouter } from "@tanstack/react-router";

import { loadCreatures } from "@/features/omnidex/creatures/data";
import { CreaturesPage } from "@/features/omnidex/creatures/creatures-page";
import {
  creaturesSearchSchema,
  compactCreaturesSearchMiddleware,
} from "@/features/omnidex/creatures/search";
import { CreaturesLoading, CreaturesLoadError } from "@/features/omnidex/creatures/states";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/creatures")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地生物图鉴"),
      "查找《星布谷地》的生物，按类别和品阶筛选，浏览生物系列并查看各条目的资料。",
    ),
  validateSearch: creaturesSearchSchema,
  search: { middlewares: [compactCreaturesSearchMiddleware] },
  loader: () => loadCreatures(),
  pendingComponent: CreaturesLoading,
  errorComponent: CreaturesError,
  component: CreaturesRoute,
});

function CreaturesRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <CreaturesPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: true })
      }
    />
  );
}

function CreaturesError() {
  const router = useRouter();
  return <CreaturesLoadError onRetry={() => void router.invalidate()} />;
}
