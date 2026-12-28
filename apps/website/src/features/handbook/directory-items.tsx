import { ChevronRightIcon } from "lucide-react";
import type { KeyboardEvent, ReactNode, Ref } from "react";
import { ResourceImage } from "@/features/resources/resource-image";
import { FilterCount } from "@/features/wiki-pages/list-page/filter-count";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/ui/components/accordion";
import { cn } from "@/ui/lib/utils";

function moveFocus(event: KeyboardEvent<HTMLButtonElement>) {
  const item = event.currentTarget;
  const targets: Record<string, Element | null | undefined> = {
    ArrowUp: item.previousElementSibling,
    ArrowDown: item.nextElementSibling,
    Home: item.parentElement?.firstElementChild,
    End: item.parentElement?.lastElementChild,
  };
  const next = targets[event.key];
  if (next instanceof HTMLButtonElement) {
    event.preventDefault();
    next.focus();
  }
}

export function DirectoryItem({
  title,
  caption,
  preview,
  selected,
  compact,
  onSelect,
  ref,
}: {
  title: string;
  caption?: string;
  preview?: string | null;
  selected: boolean;
  compact: boolean;
  onSelect: () => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={moveFocus}
      className={cn(
        "control-row flex w-full cursor-pointer items-center gap-1.5 rounded-xl p-2 text-start type-body focus-visible:control-focus-inset",
        compact ? "min-h-11" : "min-h-10",
      )}
    >
      <span className="grid min-w-0 flex-1 gap-0.5 wrap-anywhere hyphens-auto">
        <span className={selected ? "font-medium" : undefined}>{title}</span>
        {caption && (
          <span className="line-clamp-2 type-caption text-muted-foreground">{caption}</span>
        )}
      </span>
      {compact && preview && (
        <ResourceImage
          image={preview}
          alt=""
          variant="thumbnail"
          className="aspect-video w-16 shrink-0 rounded-lg"
        />
      )}
      <ChevronRightIcon
        aria-hidden
        className={cn(
          "size-4 shrink-0",
          !selected && (compact ? "text-muted-foreground" : "invisible"),
        )}
      />
    </button>
  );
}

export function DirectoryItems({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-0.5">{children}</div>;
}

export function DirectoryGroup({
  title,
  icon,
  category,
  children,
}: {
  title: string;
  icon?: string | null;
  category?: { id: number; count: number };
  children: ReactNode;
}) {
  const heading = (
    <>
      {icon && <ResourceImage image={icon} alt="" variant="sticker" className="size-6 shrink-0" />}
      <span className="min-w-0 type-name wrap-anywhere hyphens-auto">{title}</span>
    </>
  );
  if (!category) {
    return (
      <section className="py-1 first:pt-0 last:pb-0">
        <h2 className="flex min-h-11 items-center gap-2 p-2">{heading}</h2>
        <DirectoryItems>{children}</DirectoryItems>
      </section>
    );
  }
  return (
    <AccordionItem value={category.id}>
      <div
        data-directory-heading=""
        className="sticky top-0 z-1 bg-background journal-paper px-2 py-1"
      >
        <AccordionTrigger>
          {heading}
          <FilterCount count={category.count} />
        </AccordionTrigger>
      </div>
      <AccordionContent contained>
        <DirectoryItems>{children}</DirectoryItems>
      </AccordionContent>
    </AccordionItem>
  );
}
