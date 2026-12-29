import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { areaLoadSubtitle } from "../display/area-load";
import { cardSubtitle } from "../display/display-values";
import { ItemDisplayCard } from "../display/item-display-card";
import { OmnidexResults } from "../list";
import { itemKindLabels } from "./kinds";
import type { OmnidexBrowse } from "./data";
import { omnidexColumns, omnidexListPresentation, omnidexTabs } from "./presentation";
import { queryOmnidex } from "./query";
import { emptyQuery, omnidexTabSearch, type OmnidexSearch } from "./search";

export function OmnidexPage({
  data,
  search,
  onSearchChange,
}: {
  data: OmnidexBrowse;
  search: OmnidexSearch;
  onSearchChange: ListSearchChange<OmnidexSearch>;
}) {
  const result = queryOmnidex(data, search);
  const { query } = result;
  const presentation = omnidexListPresentation();
  return (
    <ListPage
      layout={query.layout}
      title={presentation.title}
      tabs={omnidexTabs()}
      view="items"
      onViewChange={(tab) => void onSearchChange(omnidexTabSearch(tab, query))}
    >
      <OmnidexResults
        presentation={presentation}
        label={presentation.title}
        layout={query.layout}
        onChange={(next, replace) => void onSearchChange(next, replace)}
        emptyQuery={emptyQuery}
        hasEntries={data.rows.length > 0}
        result={result}
        columns={omnidexColumns()}
        emptyTitle={m.search_item()}
        renderGroupControls={(group) =>
          group.key === "tags" && (
            <ToggleGroup
              aria-label={m.tag_match_mode()}
              className="max-w-full flex-wrap"
              value={[query.tagMode]}
              onValueChange={([mode]) => {
                if (mode === "and" || mode === "or")
                  void onSearchChange({ ...query, tagMode: mode });
              }}
            >
              <ToggleGroupItem value="and">{m.match_all_tags()}</ToggleGroupItem>
              <ToggleGroupItem value="or">{m.match_any_tag()}</ToggleGroupItem>
            </ToggleGroup>
          )
        }
        renderCard={(record, sort) => (
          <ItemDisplayCard
            item={record}
            imageSize={
              record.kind === "roadUnlock" || record.kind === "utilityItem" ? "compact" : "default"
            }
            subtitle={cardSubtitle(
              [itemKindLabels[record.kind](), areaLoadSubtitle(record.areaLoad, sort)],
              "second",
            )}
          />
        )}
      />
    </ListPage>
  );
}
