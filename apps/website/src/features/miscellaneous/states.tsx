import { m } from "@/paraglide/messages.js";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { miscellaneousSearchSchema } from "./search";
import { miscellaneousTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

export function MiscellaneousLoading() {
  return (
    <OmnidexListLoading
      schema={miscellaneousSearchSchema}
      presentation={listPresentation}
      columns={miscellaneousTableColumns}
      filterKeys={["rarities", "themeSeasons"]}
    />
  );
}

export function MiscellaneousLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
