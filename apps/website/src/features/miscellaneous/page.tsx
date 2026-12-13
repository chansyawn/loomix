import { OmnidexList } from "@/features/omnidex/list";
import type { loadMiscellaneous } from "./data";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { queryMiscellaneous } from "./query";
import { emptyQuery } from "./search";
import type { MiscellaneousSearch } from "./search";
import { miscellaneousTableColumns } from "./table-columns";
import { listPresentation } from "./list-presentation";

type SearchUpdate = MiscellaneousSearch | ((previous: MiscellaneousSearch) => MiscellaneousSearch);

export function MiscellaneousPage({
  data,
  search,
  onSearchChange,
}: {
  data: Awaited<ReturnType<typeof loadMiscellaneous>>;
  search: MiscellaneousSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  return (
    <OmnidexList
      presentation={listPresentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      count={(view) => data[view].length}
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
