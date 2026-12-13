import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { filterKeys, furnitureSearchSchema } from "./search";
import { furnitureTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function FurnitureLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = furnitureSearchSchema.parse(raw);
  return (
    <OmnidexListLoading
      presentation={listPresentation(search.view)}
      search={search}
      columns={furnitureTableColumns(search.view)}
      selectedFilters={filterKeys.flatMap((key) => search[key])}
    />
  );
}

export function FurnitureLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
