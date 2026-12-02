import { Await, createFileRoute } from "@tanstack/react-router";
import { DetailPageLoading } from "@/features/detail-page/detail-page";
import { starseaDetailRequest } from "@/features/starsea/data";
import { StarseaDetailPage } from "@/features/starsea/detail-page";
import { StarseaError, StarseaNotFound } from "@/features/starsea/states";

export const Route = createFileRoute("/starsea_/islets/$id")({
  ssr: false,
  beforeLoad: ({ params }) => ({ request: starseaDetailRequest(params.id) }),
  loader: ({ context }) => context.request.load(),
  pendingComponent: StarseaDetailLoading,
  errorComponent: StarseaError,
  notFoundComponent: StarseaNotFound,
  component: StarseaRoute,
});

function StarseaDetailLoading() {
  const imageAspect = Route.useRouteContext({ select: (context) => context.request?.imageAspect });
  const status = (
    <p role="status" className="sr-only">
      正在加载星屿资料
    </p>
  );
  if (!imageAspect) return status;
  return (
    <Await promise={imageAspect} fallback={status}>
      {(aspect) =>
        aspect ? <DetailPageLoading label="正在加载星屿资料" imageAspect={aspect} /> : status
      }
    </Await>
  );
}

function StarseaRoute() {
  const islet = Route.useLoaderData();
  return <StarseaDetailPage key={islet.id} islet={islet} />;
}
