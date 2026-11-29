import { Menu } from "@base-ui/react/menu";
import { ListIcon } from "lucide-react";
import { cloneElement, Fragment, type ReactElement } from "react";
import { Button } from "@/ui/components/button";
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
  items: readonly (DetailNavLink & { children?: readonly DetailNavLink[] })[];
};

type DetailNavLink = {
  key: string | number;
  label: string;
  link: ReactElement<{ className?: string }>;
};

const headingClass = "px-2.5 py-1.5 text-xs font-medium wrap-break-word text-muted-foreground";
const linkClass =
  "flex min-h-9 min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm wrap-break-word text-muted-foreground outline-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-current:bg-muted data-current:text-foreground";
const menuLinkClass =
  "flex min-h-11 min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-sm wrap-break-word outline-hidden select-none data-current:bg-muted data-highlighted:bg-accent data-highlighted:text-accent-foreground";
const childListClass = "ms-3 flex flex-col gap-0.5 border-s ps-1.5";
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
        aria-label="页内导航"
        render={<Button variant="ghost" className="h-11" />}
      >
        <ListIcon data-icon="inline-start" />
        导航
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-w-(--available-width)">
        {groups.map(({ title, label, lists, notice }, index) => (
          <Fragment key={title}>
            {index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuGroup>
              <DropdownMenuLabel>{label ?? title}</DropdownMenuLabel>
              {lists.map((list) => (
                <DropdownMenuGroup key={list.key}>
                  {list.label && <DropdownMenuLabel>{list.label}</DropdownMenuLabel>}
                  {list.items.map(({ children, ...item }) => (
                    <div key={item.key}>
                      <DetailNavMenuLink item={item} />
                      {children && (
                        <DropdownMenuGroup aria-label={item.label}>
                          <div className={childListClass}>
                            {children.map((child) => (
                              <DetailNavMenuLink key={child.key} item={child} />
                            ))}
                          </div>
                        </DropdownMenuGroup>
                      )}
                    </div>
                  ))}
                </DropdownMenuGroup>
              ))}
              {notice && <p className={noteClass}>{notice}</p>}
            </DropdownMenuGroup>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DetailNavGroup({ title, label = title, lists, notice }: DetailNavigation) {
  return (
    <nav
      aria-label={label}
      className="flex min-w-0 flex-col gap-1 not-first:border-t not-first:pt-2"
    >
      <p className={headingClass}>{title}</p>
      {lists.map((list) => (
        <div key={list.key}>
          {list.label && <p className={headingClass}>{list.label}</p>}
          <ul className="flex flex-col gap-0.5" aria-label={list.label}>
            {list.items.map(({ key, link, children }) => (
              <li key={key} className="flex flex-col gap-0.5">
                {cloneElement(link, { className: linkClass })}
                {children && (
                  <ul className={childListClass}>
                    {children.map((child) => (
                      <li key={child.key}>{cloneElement(child.link, { className: linkClass })}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {notice && <p className={noteClass}>{notice}</p>}
    </nav>
  );
}

function DetailNavMenuLink({ item }: { item: DetailNavLink }) {
  return (
    <Menu.LinkItem label={item.label} render={item.link} closeOnClick className={menuLinkClass} />
  );
}
