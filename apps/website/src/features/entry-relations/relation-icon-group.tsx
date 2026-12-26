import type { LinkComponentProps } from "@tanstack/react-router";
import { ResourceImage } from "@/features/resources/resource-image";
import { cornerLink } from "@/features/wiki-pages/list-page/card-styles";
import { Popover, PopoverTrigger } from "@/ui/components/popover";
import { OverflowListContent, OverflowListTrigger } from "@/ui/components/overflow-list";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { GameplayRelationItem } from "./gameplay-relation-item";
import { EntryLink } from "./links";

type RelationIcon = {
  id: number;
  name: string;
  image: string | null;
};

export function RelationIconStack({
  items,
  destination,
}: {
  items: readonly RelationIcon[];
  destination: (item: RelationIcon) => LinkComponentProps<"a">;
}) {
  return (
    <span className="flex">
      {items.map((item) => (
        <Tooltip key={item.id}>
          <TooltipTrigger
            render={
              <EntryLink
                {...destination(item)}
                aria-label={item.name}
                className={`${cornerLink} size-[clamp(1.5rem,13cqw,2.5rem)] hover:z-10 focus-visible:z-10`}
              />
            }
          >
            <ResourceImage
              image={item.image}
              alt=""
              variant="sticker"
              className="artwork-corner absolute size-[110%]"
            />
          </TooltipTrigger>
          <TooltipContent sideOffset={8}>{item.name}</TooltipContent>
        </Tooltip>
      ))}
    </span>
  );
}

export function RelationIconGroup<Item extends RelationIcon>({
  items,
  label,
  destination,
  size = "default",
}: {
  items: readonly Item[];
  label: string;
  destination: (item: Item) => LinkComponentProps<"a"> | undefined;
  size?: "default" | "sm";
}) {
  if (!items.length) return null;
  const limit = 4;
  const remaining = items.length - limit;
  return (
    <Popover>
      <div
        className={cn("flex min-w-0 flex-wrap items-center", size === "sm" ? "gap-0.5" : "gap-1")}
        role="group"
        aria-label={label}
      >
        {items.slice(0, limit).map((item) => (
          <Tooltip key={item.id}>
            <TooltipTrigger render={<PopoverTrigger />} aria-label={item.name}>
              <ResourceImage
                image={item.image}
                alt=""
                variant="thumbnail"
                className={cn(
                  size === "sm" ? "size-6" : "size-8",
                  "motion-safe:transition-transform motion-safe:hover:scale-110",
                )}
              />
            </TooltipTrigger>
            <TooltipContent>{item.name}</TooltipContent>
          </Tooltip>
        ))}
        {remaining > 0 && (
          <OverflowListTrigger label={label} count={items.length} remaining={remaining} />
        )}
      </div>
      <OverflowListContent label={label} count={items.length}>
        {items.map((item) => (
          <li key={item.id}>
            <GameplayRelationItem
              lines="all"
              name={item.name}
              media={item.image}
              destination={destination(item)}
            />
          </li>
        ))}
      </OverflowListContent>
    </Popover>
  );
}
