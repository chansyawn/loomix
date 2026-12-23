import { usePageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { createFileRoute } from "@tanstack/react-router";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { loadHairDyeingData } from "@/features/hair-dyeing/data";
import { DyeingPage } from "@/features/hair-dyeing/page";
import { DyeingLoading } from "@/features/hair-dyeing/layout";
import { dyeingSearchMiddleware, dyeingSearchSchema } from "@/features/hair-dyeing/search";
import { toolNavigation } from "@/features/wiki-pages/tool-navigation";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/hair-dyeing")({
  validateSearch: dyeingSearchSchema,
  search: { middlewares: [dyeingSearchMiddleware] },
  head: ({ match }) => staticPageHead(match.fullPath),
  loader: () => loadHairDyeingData(),
  pendingComponent: DyeingLoading,
  errorComponent: DyeingError,
  component: DyeingRoute,
});

function DyeingRoute() {
  const navigate = Route.useNavigate();
  return (
    <DyeingPage
      data={usePageView(Route.useLoaderData())}
      search={Route.useSearch()}
      onChange={(search) => void navigate(toolNavigation(search))}
    />
  );
}

function DyeingError() {
  return <PageLoadError title={m.dye_error()} />;
}
