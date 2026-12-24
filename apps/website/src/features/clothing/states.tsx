import { m } from "@/paraglide/messages.js";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { clothingSearchSchema, filterKeys } from "./search";
import { clothingTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function ClothingLoading() {
  return (
    <OmnidexListLoading
      schema={clothingSearchSchema}
      presentation={listPresentation}
      columns={clothingTableColumns}
      filterKeys={filterKeys}
    />
  );
}

export function ClothingLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
