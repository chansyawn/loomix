import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { clothingSearchSchema, filterKeys } from "./search";
import { clothingTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function ClothingLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = clothingSearchSchema.parse(raw);
  return (
    <OmnidexListLoading
      presentation={listPresentation(search.view)}
      search={search}
      columns={clothingTableColumns(search.view)}
      selectedFilters={filterKeys.flatMap((key) => search[key])}
    />
  );
}

export function ClothingLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
