import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ListLoadError } from "@/features/list-page/states";
import { loadDyeingTopic } from "@/features/topics/hair-dyeing/data";
import { DyeingPage } from "@/features/topics/hair-dyeing/page";

export const Route = createFileRoute("/topics/hair-dyeing")({
  ssr: false,
  head: () => ({ meta: [{ title: "染发 · 专题 · 络米星集" }] }),
  loader: () => loadDyeingTopic(),
  pendingComponent: () => (
    <p role="status" className="py-8 text-muted-foreground">
      正在加载染发配方和花材…
    </p>
  ),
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
