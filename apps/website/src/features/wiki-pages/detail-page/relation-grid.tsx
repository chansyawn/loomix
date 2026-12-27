import { relationGrid } from "@/features/entry-relations/grid";
import { m } from "@/paraglide/messages.js";
import { ExpandButton, relationPreviewCount } from "./expand-button";
import { SearchInput } from "@/features/name-search/search-input";
import { filterRelations, relationSearchThreshold } from "@/features/entry-relations/model";
import { useReadingState } from "./reading-state";
import { DetailChapter, type DetailSection } from "./chapter";

const layouts = {
  members: relationGrid.members,
  uses: relationGrid.compact,
  wideUses: relationGrid.wide,
  standard: relationGrid.standard,
};

export function RelationGrid({
  id,
  title,
  guides,
  handbook,
  link,
  relations: items,
  layout = "standard",
  hint,
  footer,
}: Extract<DetailSection, { relations: readonly unknown[] }>) {
  const [{ expanded, keyword }, setGrid] = useReadingState(
    "grid",
    { expanded: false, keyword: "" },
    id,
  );
  const searchable = items.length >= relationSearchThreshold;
  const search = searchable ? keyword.trim() : "";
  const filtered = filterRelations(items, search);
  const collapsible =
    (layout === "uses" || layout === "wideUses") && items.length > relationPreviewCount;
  const visible =
    collapsible && !search && !expanded ? items.slice(0, relationPreviewCount) : filtered;
  const groups = new Map<number | undefined, (typeof items)[number][]>();
  for (const item of visible) {
    const key = item.group?.id;
    const entries = groups.get(key);
    if (entries) entries.push(item);
    else groups.set(key, [item]);
  }

  const hasActions = searchable || collapsible;

  return (
    <DetailChapter
      id={id}
      title={title}
      guides={guides}
      handbook={handbook}
      link={link}
      hint={hint}
      count={search ? `${filtered.length} / ${items.length}` : items.length}
      actions={
        hasActions
          ? (scrollToHeading, contentId) => (
              <>
                {collapsible && !search && (
                  <ExpandButton
                    label={title}
                    expanded={expanded}
                    contentId={contentId}
                    onClick={() => {
                      if (expanded) scrollToHeading();
                      setGrid({ expanded: !expanded, keyword: "" });
                    }}
                  />
                )}
                {searchable && (
                  <SearchInput
                    size="sm"
                    className="w-full @xl:w-52"
                    ariaLabel={`${m.search()} · ${title}`}
                    placeholder={m.search()}
                    value={keyword}
                    onValueChange={(keyword) => {
                      scrollToHeading();
                      setGrid({ expanded, keyword });
                    }}
                  />
                )}
              </>
            )
          : undefined
      }
    >
      <div className="grid min-w-0 gap-3">
        {Array.from(groups, ([id, entries]) => (
          <div key={id ?? "default"} className="grid min-w-0 gap-2">
            {entries[0]?.group?.label && (
              <h3 className="type-name">
                {entries[0].group.label} · {entries.length}
              </h3>
            )}
            <ul className={layouts[layout]}>
              {entries.map(({ key, content }) => (
                <li key={key} className="min-w-0">
                  {content}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!filtered.length && (
          <p className="type-body text-muted-foreground">{m.list_no_matches({ title })}</p>
        )}
        {footer}
      </div>
    </DetailChapter>
  );
}
