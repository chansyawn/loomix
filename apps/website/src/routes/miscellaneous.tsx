import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadMiscellaneous } from "@/features/omnidex/miscellaneous/data";
import { MiscellaneousPage } from "@/features/omnidex/miscellaneous/miscellaneous-page";
import {
  compactMiscellaneousSearchMiddleware,
  miscellaneousSearchSchema,
} from "@/features/omnidex/miscellaneous/search";
import {
  MiscellaneousLoadError,
  MiscellaneousLoading,
} from "@/features/omnidex/miscellaneous/states";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/miscellaneous")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地杂物图鉴"),
      "查找《星布谷地》的材料、道具和货币等杂物，按类别或名称筛选，打开详情查看物品资料与用途。",
    ),
  validateSearch: miscellaneousSearchSchema,
  search: { middlewares: [compactMiscellaneousSearchMiddleware] },
  loader: () => loadMiscellaneous(),
  pendingComponent: MiscellaneousLoading,
  errorComponent: MiscellaneousError,
  component: MiscellaneousRoute,
});

function MiscellaneousRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <MiscellaneousPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: true })
      }
    />
  );
}

function MiscellaneousError() {
  const router = useRouter();
  return <MiscellaneousLoadError onRetry={() => void router.invalidate()} />;
}
