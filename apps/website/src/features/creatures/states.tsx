import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { creaturesSearchSchema, filterKeys } from "./search";
import { creaturesTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function CreaturesLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = creaturesSearchSchema.parse(raw);
  return (
    <OmnidexListLoading
      presentation={listPresentation(search.view)}
      search={search}
      columns={creaturesTableColumns(search.view)}
      selectedFilters={filterKeys.flatMap((key) => search[key])}
    />
  );
}

export function CreaturesLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
