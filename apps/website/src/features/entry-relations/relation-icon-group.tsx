import type { LinkComponentProps } from "@tanstack/react-router";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { EntryLink } from "./links";

type RelationIcon = {
  id: number;
  name: string;
  image: string | null;
};

export function RelationIconStack({ items }: { items: readonly RelationIcon[] }) {
  return (
    <span className="flex drop-shadow-[0_1px_2px_#0009]">
      {items.map((item) => (
        <ResourceImage
          key={item.id}
          image={item.image}
          alt={item.name}
          variant="thumbnail"
          className="size-[clamp(1.5rem,14cqw,2.75rem)] not-first:-ms-1"
        />
      ))}
    </span>
  );
}

export function RelationIconGroup<Item extends RelationIcon>({
  items,
  label,
  destination,
  limit = 4,
}: {
  items: readonly Item[];
  label: string;
  destination: (item: Item) => LinkComponentProps<"a"> | undefined;
  limit?: number;
}) {
  if (!items.length) return null;
  const remaining = items.length - limit;
  return (
    <Popover>
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        {items.slice(0, limit).map((item) => (
          <Tooltip key={item.id}>
            <TooltipTrigger render={<PopoverTrigger />} aria-label={item.name}>
              <ResourceImage
                image={item.image}
                alt=""
                variant="thumbnail"
                className="size-8 motion-safe:transition-transform motion-safe:hover:scale-110"
              />
            </TooltipTrigger>
            <TooltipContent>{item.name}</TooltipContent>
          </Tooltip>
        ))}
        {remaining > 0 && (
          <PopoverTrigger render={<Button size="xs" variant="ghost" />}>
            +{remaining}
          </PopoverTrigger>
        )}
      </div>
      <PopoverContent className="max-h-(--available-height) w-88 max-w-(--available-width)">
        <PopoverTitle>
          {label} · {items.length}
        </PopoverTitle>
        <ul className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto overscroll-contain">
          {items.map((item) => {
            const link = destination(item);
            const content = (
              <>
                <ResourceImage
                  image={item.image}
                  alt=""
                  variant="thumbnail"
                  className="size-8 shrink-0"
                />
                <span className="wrap-anywhere whitespace-normal">{item.name}</span>
              </>
            );
            return (
              <li key={item.id}>
                {link ? (
                  <EntryLink
                    {...link}
                    className="flex items-center gap-1.5 rounded-md hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2"
                  >
                    {content}
                  </EntryLink>
                ) : (
                  <span className="flex items-center gap-1.5">{content}</span>
                )}
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
