import { relationGrid } from "@/features/entry-relations/grid";
import { m } from "@/paraglide/messages.js";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/ui/lib/utils";
import { Button } from "@/ui/components/button";
import { SearchInput } from "@/ui/components/search-input";
import { filterRelations, relationSearchThreshold } from "@/features/entry-relations/model";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { useReadingState } from "./reading-state";
import { DetailChapter, type DetailSection } from "./chapter";

const collapsedRows = 4;
const columnVisibility = [
  { item: "", toggle: "" },
  { item: "@max-[24.5rem]:hidden", toggle: "@min-[24.5rem]:hidden" },
  { item: "@max-[37rem]:hidden", toggle: "@min-[37rem]:hidden" },
  { item: "@max-[49.5rem]:hidden", toggle: "@min-[49.5rem]:hidden" },
];

function visibilityForCount(count: number) {
  return columnVisibility[Math.ceil(count / collapsedRows) - 1];
}

export function RelationGrid({
  id,
  title,
  headingId,
  relations: items,
  hint,
}: Extract<DetailSection, { relations: readonly unknown[] }>) {
  const [{ expanded, keyword }, setGrid] = useReadingState(
    "grid",
    { expanded: false, keyword: "" },
    id,
  );
  const searchable = items.length >= relationSearchThreshold;
  const search = searchable ? keyword.trim() : "";
  const filtered = filterRelations(items, search);
  const grouped = items.some((item) => item.group);
  const collapsed = !grouped && !search && !expanded;
  const visible = collapsed ? items.slice(0, collapsedRows * columnVisibility.length) : filtered;
  const groups = new Map<number | undefined, (typeof items)[number][]>();
  for (const item of visible) {
    const key = item.group?.id;
    const entries = groups.get(key);
    if (entries) entries.push(item);
    else groups.set(key, [item]);
  }

  const toggleLabel = expanded ? m.collapse() : m.expand();

  return (
    <DetailChapter
      id={id}
      title={title}
      headingId={headingId}
      count={search ? `${filtered.length} / ${items.length}` : items.length}
      actions={(scrollToHeading, contentId) => (
        <>
          {searchable && (
            <SearchInput
              className="order-last w-full @xl:order-0 @xl:w-52"
              ariaLabel={`${m.search()} · ${title}`}
              placeholder={m.search()}
              value={keyword}
              onValueChange={(keyword) => {
                scrollToHeading();
                setGrid({ expanded, keyword });
              }}
            />
          )}

          {!grouped && !search && items.length > collapsedRows && (
            <Button
              className={visibilityForCount(items.length)?.toggle}
              type="button"
              size="sm"
              variant="ghost"
              aria-label={`${toggleLabel}${title}`}
              aria-expanded={expanded}
              aria-controls={contentId}
              onClick={() => {
                if (expanded) scrollToHeading();
                setGrid({ expanded: !expanded, keyword: "" });
              }}
            >
              {toggleLabel}
              <ChevronDownIcon
                data-icon="inline-end"
                aria-hidden="true"
                className="group-aria-expanded/button:rotate-180"
              />
            </Button>
          )}
        </>
      )}
    >
      <div className="grid min-w-0 gap-3">
        {hint && <p className="text-xs/relaxed text-muted-foreground">{hint}</p>}
        {Array.from(groups, ([id, entries]) => (
          <div key={id ?? "default"} className="grid min-w-0 gap-2">
            {entries[0]?.group?.label && (
              <h3 className="text-sm font-medium">
                {entries[0].group.label} · {entries.length}
              </h3>
            )}
            <ul className={relationGrid.standard}>
              {entries.map(({ key, group: _group, ...item }, index) => (
                <li
                  key={key}
                  className={cn("min-w-0", collapsed && visibilityForCount(index + 1).item)}
                >
                  <GameplayRelationItem {...item} />
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!filtered.length && (
          <p className="text-sm text-muted-foreground">{m.list_no_matches({ title })}</p>
        )}
      </div>
    </DetailChapter>
  );
}
