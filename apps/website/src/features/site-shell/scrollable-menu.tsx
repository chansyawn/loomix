import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";

function observeMenuScroll(content: HTMLDivElement) {
  const updateEdges = () => {
    const { scrollTop, scrollHeight, clientHeight } = content;
    content.toggleAttribute("data-scroll-up", scrollTop > 1);
    content.toggleAttribute("data-scroll-down", scrollHeight - clientHeight - scrollTop > 1);
  };

  const observer = new ResizeObserver(() => {
    content.querySelector('[aria-current="page"]')?.scrollIntoView({
      block: "nearest",
      behavior: "instant",
    });
    updateEdges();
  });
  observer.observe(content);
  observer.observe(content.firstElementChild!);
  content.addEventListener("scroll", updateEdges);
  return () => {
    observer.disconnect();
    content.removeEventListener("scroll", updateEdges);
  };
}

function MenuScrollButton({ direction }: { direction: "up" | "down" }) {
  const up = direction === "up";
  const Icon = up ? ChevronUpIcon : ChevronDownIcon;
  return (
    <div data-menu-scroll={direction}>
      <Button
        iconOnly
        size="sm"
        aria-label={up ? m.sidebar_scroll_up() : m.sidebar_scroll_down()}
        onClick={(event) => {
          const menu = event.currentTarget.closest<HTMLElement>('[data-sidebar="content"]');
          if (menu) menu.scrollBy({ top: (up ? -1 : 1) * menu.clientHeight * 0.5 });
        }}
      >
        <Icon aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </Button>
    </div>
  );
}

export function ScrollableMenu({
  activePath,
  children,
}: {
  activePath: string;
  children: ReactNode;
}) {
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => observeMenuScroll(menu.current!), [activePath]);

  return (
    <div
      data-sidebar="content"
      ref={menu}
      className="no-scrollbar flex min-h-0 flex-1 flex-col motion-safe:scroll-smooth"
    >
      <div className="grid shrink-0 grid-cols-1 *:col-start-1 *:row-start-1">
        <MenuScrollButton direction="up" />
        <div className="flex flex-col gap-3 py-1">{children}</div>
        <MenuScrollButton direction="down" />
      </div>
    </div>
  );
}
