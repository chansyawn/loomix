import { m } from "@/paraglide/messages.js";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { filterKeys, furnitureSearchSchema } from "./search";
import { furnitureTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function FurnitureLoading() {
  return (
    <OmnidexListLoading
      schema={furnitureSearchSchema}
      presentation={listPresentation}
      columns={furnitureTableColumns}
      filterKeys={filterKeys}
    />
  );
}

export function FurnitureLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
