import { m } from "@/paraglide/messages.js";
import { createFileRoute } from "@tanstack/react-router";
import { loadVignetteList } from "@/features/vignettes/data";
import { VignetteListPage } from "@/features/vignettes/list-page";
import { vignetteSearchMiddleware, vignetteSearchSchema } from "@/features/vignettes/search";
import { VignetteError, VignetteListLoading } from "@/features/vignettes/states";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/vignettes")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_vignettes(), m.seo_vignettes()),
  validateSearch: vignetteSearchSchema,
  search: { middlewares: [vignetteSearchMiddleware] },
  loader: () => loadVignetteList(),
  pendingComponent: VignetteListLoading,
  errorComponent: VignetteError,
  component: VignettesRoute,
});

function VignettesRoute() {
  const navigate = Route.useNavigate();
  return (
    <VignetteListPage
      entries={Route.useLoaderData()}
      search={Route.useSearch()}
      onChange={(patch, replace) =>
        void navigate({
          search: (previous) => ({ ...previous, ...patch }),
          replace,
          resetScroll: false,
        })
      }
    />
  );
}
