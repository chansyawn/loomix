import { m } from "@/paraglide/messages.js";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { loadHairDyeingData } from "@/features/tools/hair-dyeing/data";
import { DyeingPage } from "@/features/tools/hair-dyeing/page";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/hair-dyeing")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地染发配方与花材"),
      "按目标发色查询《星布谷地》的染发配方，或用手头的花材反查可染发色，查看单花和双花搭配。",
    ),
  loader: () => loadHairDyeingData(),
  pendingComponent: () => <DyeingPage />,
  errorComponent: DyeingError,
  component: DyeingRoute,
});

function DyeingRoute() {
  return <DyeingPage data={Route.useLoaderData()} />;
}

function DyeingError() {
  const router = useRouter();
  return <ListLoadError title={m.dye_error()} onRetry={() => void router.invalidate()} />;
}
