import { m } from "@/paraglide/messages.js";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { filterKeys, plantsSearchSchema } from "./search";
import { plantsTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function PlantsLoading() {
  return (
    <OmnidexListLoading
      schema={plantsSearchSchema}
      presentation={listPresentation}
      columns={plantsTableColumns}
      filterKeys={filterKeys}
    />
  );
}

export function PlantsLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
