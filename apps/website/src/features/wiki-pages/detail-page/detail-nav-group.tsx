import { m } from "@/paraglide/messages.js";
import { Menu } from "@base-ui/react/menu";
import { ListIcon } from "lucide-react";
import { cloneElement, Fragment, type ReactElement } from "react";
import { Button } from "@/ui/components/button";
import { SearchInput } from "@/ui/components/search-input";
import { filterRelations, relationSearchThreshold } from "@/features/entry-relations/model";
import { useReadingState } from "./reading-state";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";

type DetailNavList = {
  key: string;
  label?: string;
  items: readonly DetailNavLink[];
};

type DetailNavLink = {
  key: string | number;
  label: string;
  link: ReactElement<{ className?: string }>;
};

const groupClass = "flex min-w-0 flex-col gap-1";
const listClass = "flex min-w-0 flex-col gap-0.5";
const headingClass = "block text-sm font-semibold wrap-break-word text-foreground";
const listHeadingClass = "block text-xs font-medium wrap-break-word text-muted-foreground";
const linkClass =
  "flex min-h-9 min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm wrap-break-word text-muted-foreground outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";
const noteClass = "px-2.5 py-1.5 text-xs/5 text-muted-foreground";

export type DetailNavigation = {
  title: string;
  label?: string;
  lists: readonly DetailNavList[];
  notice?: string;
};

export function DetailNavMenu({ groups }: { groups: readonly DetailNavigation[] }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={m.page_navigation()}
        render={<Button variant="ghost" className="h-11" />}
      >
        <ListIcon data-icon="inline-start" />
        {m.navigation()}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-w-(--available-width)">
        <div className="flex flex-col gap-1 p-1.5">
          {groups.map(({ title, lists, notice }, index) => (
            <Fragment key={title}>
              {index > 0 && <DropdownMenuSeparator />}
              <DropdownMenuGroup>
                <div className={groupClass}>
                  <DropdownMenuLabel>
                    <span className={headingClass}>{title}</span>
                  </DropdownMenuLabel>
                  {lists.map((list) => (
                    <DropdownMenuGroup key={list.key}>
                      <div className={listClass}>
                        {list.label && (
                          <DropdownMenuLabel>
                            <span className={listHeadingClass}>{list.label}</span>
                          </DropdownMenuLabel>
                        )}
                        {list.items.map(({ key, label, link }) => (
                          <Menu.LinkItem
                            key={key}
                            label={label}
                            render={link}
                            closeOnClick
                            className={`${linkClass} hover:bg-muted/60 data-current:bg-muted data-current:text-foreground data-highlighted:bg-muted/60 data-highlighted:text-foreground`}
                          />
                        ))}
                      </div>
                    </DropdownMenuGroup>
                  ))}
                  {notice && <p className={noteClass}>{notice}</p>}
                </div>
              </DropdownMenuGroup>
            </Fragment>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DetailNavGroup({ title, label = title, lists, notice }: DetailNavigation) {
  const [keyword, setKeyword] = useReadingState("keyword", "", `navigation-${lists[0]?.key}`);
  const searchable = lists.some(
    (list) => list.label && list.items.length >= relationSearchThreshold,
  );
  const visible =
    searchable && keyword.trim()
      ? lists.flatMap((list) => {
          const items = filterRelations(list.items, keyword, (item) => item.label);
          return items.length ? [{ ...list, items }] : [];
        })
      : lists;
  return (
    <nav
      aria-label={label}
      className={`${groupClass} not-first:border-t not-first:border-border/50 not-first:pt-2`}
    >
      <p className={`${headingClass} px-2 py-1`}>{title}</p>
      {searchable && (
        <SearchInput
          ariaLabel={m.search_name({ label: title })}
          placeholder={m.search()}
          value={keyword}
          onValueChange={setKeyword}
        />
      )}
      {!visible.length && <p className={noteClass}>{m.list_no_matches({ title })}</p>}
      {visible.map((list) => (
        <div key={list.key} className={listClass}>
          {list.label && <p className={`${listHeadingClass} px-2 py-1`}>{list.label}</p>}
          <ul className={listClass} aria-label={list.label}>
            {list.items.map(({ key, link }) => (
              <li key={key}>
                {cloneElement(link, {
                  className: `${linkClass} transition-colors hover:bg-muted data-current:bg-muted data-current:font-medium data-current:text-foreground`,
                })}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {notice && <p className={noteClass}>{notice}</p>}
    </nav>
  );
}
