import { m } from "@/paraglide/messages.js";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { creaturesSearchSchema, filterKeys } from "./search";
import { creaturesTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function CreaturesLoading() {
  return (
    <OmnidexListLoading
      schema={creaturesSearchSchema}
      presentation={listPresentation}
      columns={creaturesTableColumns}
      filterKeys={filterKeys}
    />
  );
}

export function CreaturesLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
