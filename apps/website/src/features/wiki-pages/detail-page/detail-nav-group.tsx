import { Menu } from "@base-ui/react/menu";
import { CheckIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { PageNavigationAction } from "@/features/site-shell/header-action";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import { DetailSectionLink, type DetailTocEntry } from "./use-detail-toc";

const linkClass =
  "flex min-h-9 items-center journal-shape control-feedback px-3 py-1.5 type-body wrap-anywhere text-muted-foreground [--shape-radius:1.125rem] hover:text-foreground focus-visible:text-foreground data-current:font-semibold";

export function DetailNavMenu({ toc }: { toc: DetailTocEntry[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-detail-menu="" render={<PageNavigationAction />} />
      <DropdownMenuContent
        align="end"
        className="max-h-[min(60dvh,var(--available-height))] w-64 overscroll-contain"
      >
        {toc.map(({ id, title, current }) => (
          <Menu.LinkItem
            key={id}
            label={title}
            render={<DetailSectionLink section={id} currentSection={current} />}
            closeOnClick
            className="menu-option min-h-9 cursor-pointer justify-between data-current:font-medium"
          >
            {title}
            {current && <CheckIcon aria-hidden="true" />}
          </Menu.LinkItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DetailNavLinks({ toc }: { toc: DetailTocEntry[] }) {
  return (
    <nav aria-label={m.page_contents()} className="flex flex-col gap-0.5">
      <p className="px-3 pb-1 type-caption text-muted-foreground">{m.table_of_contents()}</p>
      {toc.map(({ id, title, current, count }) => (
        <DetailSectionLink key={id} section={id} currentSection={current} className={linkClass}>
          <span className="min-w-0 hyphens-auto">{title}</span>
          {count !== undefined && (
            <span className="ms-auto shrink-0 ps-2 type-caption tabular-nums" aria-hidden="true">
              {count}
            </span>
          )}
        </DetailSectionLink>
      ))}
    </nav>
  );
}
