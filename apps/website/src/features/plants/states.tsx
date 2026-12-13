import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { filterKeys, plantsSearchSchema } from "./search";
import { plantsTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function PlantsLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = plantsSearchSchema.parse(raw);
  return (
    <OmnidexListLoading
      presentation={listPresentation(search.view)}
      search={search}
      columns={plantsTableColumns(search.view)}
      selectedFilters={filterKeys.flatMap((key) => search[key])}
    />
  );
}

export function PlantsLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
