import { Menu } from "@base-ui/react/menu";
import { ListIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import { DetailSectionLink, type DetailTocEntry } from "./use-detail-toc";

const linkClass =
  "flex min-h-9 items-center rounded-lg px-2.5 py-1.5 text-sm wrap-anywhere text-muted-foreground outline-hidden hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-current:bg-muted data-current:font-medium data-current:text-foreground";

export function DetailNavMenu({ toc }: { toc: DetailTocEntry[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-detail-menu=""
        aria-label={m.page_navigation()}
        render={<Button variant="ghost" className="h-11 max-md:w-11" />}
      >
        <ListIcon aria-hidden="true" />
        <span className="hidden md:inline">{m.navigation()}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[min(60dvh,var(--available-height))] w-64 max-w-(--available-width) overscroll-contain"
      >
        {toc.map(({ id, title, current }) => (
          <Menu.LinkItem
            key={id}
            label={title}
            render={<DetailSectionLink section={id} currentSection={current} />}
            closeOnClick
            className={`${linkClass} data-highlighted:bg-muted/60 data-highlighted:text-foreground`}
          >
            {title}
          </Menu.LinkItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DetailNavLinks({ toc }: { toc: DetailTocEntry[] }) {
  return (
    <nav aria-label={m.page_contents()} className="flex flex-col gap-0.5">
      <p className="px-2.5 py-1 text-sm font-semibold">{m.table_of_contents()}</p>
      {toc.map(({ id, title, current }) => (
        <DetailSectionLink key={id} section={id} currentSection={current} className={linkClass}>
          {title}
        </DetailSectionLink>
      ))}
    </nav>
  );
}
