import { OmnidexList } from "@/features/omnidex/list";
import type { projectMiscellaneous } from "./data";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { queryMiscellaneous } from "./query";
import { emptyQuery } from "./search";
import type { MiscellaneousSearch } from "./search";
import { miscellaneousTableColumns } from "./table-columns";
import { listPresentation } from "./list-presentation";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";

export function MiscellaneousPage({
  data,
  search,
  onSearchChange,
}: {
  data: ReturnType<typeof projectMiscellaneous>;
  search: MiscellaneousSearch;
  onSearchChange: ListSearchChange<MiscellaneousSearch>;
}) {
  return (
    <OmnidexList
      presentation={listPresentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      hasEntries={data[search.view].length > 0}
      result={queryMiscellaneous(data[search.view], search)}
      columns={miscellaneousTableColumns()}
      renderCard={(row) => (
        <ItemDisplayCard
          item={row}
          imageSize={search.view === "utilities" ? "compact" : "default"}
        />
      )}
    />
  );
}
