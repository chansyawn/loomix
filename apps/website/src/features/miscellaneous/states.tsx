import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { miscellaneousSearchSchema } from "./search";
import { miscellaneousTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function MiscellaneousLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = miscellaneousSearchSchema.parse(raw);
  return (
    <OmnidexListLoading
      presentation={listPresentation(search.view)}
      search={search}
      columns={miscellaneousTableColumns()}
      selectedFilters={search.rarities}
    />
  );
}

export function MiscellaneousLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
