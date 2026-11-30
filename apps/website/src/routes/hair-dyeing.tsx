import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ListLoadError } from "@/features/list-page/states";
import { loadDyeingTopic } from "@/features/topics/hair-dyeing/data";
import { DyeingPage } from "@/features/topics/hair-dyeing/page";
import { site } from "@/site";

export const Route = createFileRoute("/hair-dyeing")({
  ssr: false,
  head: () => ({ meta: [{ title: `染发 · 专题 · ${site.name}` }] }),
  loader: () => loadDyeingTopic(),
  pendingComponent: () => <DyeingPage />,
  errorComponent: DyeingError,
  component: DyeingRoute,
});

function DyeingRoute() {
  return <DyeingPage data={Route.useLoaderData()} />;
}

function DyeingError() {
  const router = useRouter();
  return <ListLoadError title="染发专题暂时无法加载" onRetry={() => void router.invalidate()} />;
}
