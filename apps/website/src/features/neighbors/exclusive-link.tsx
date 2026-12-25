import { EntryLink } from "@/features/entry-relations/links";
import type { RewardItem } from "@/features/entry-relations/reward-data";
import { itemLocation } from "@/features/omnidex/entry-location";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";

export const exclusiveAnchor = (id: number) => `exclusive-${id}`;

export function RewardCardLink({ item }: { item: RewardItem }) {
  if (!item.card) return null;
  return (
    <Tooltip>
      <TooltipTrigger
        render={<EntryLink {...itemLocation(item)} />}
        className="group grid shrink-0"
        id={exclusiveAnchor(item.id)}
        data-anchor-highlight=""
        aria-label={item.name}
      >
        <span className="grid size-9 place-items-center rounded-full bg-background shadow-paper group-hover:bg-muted group-focus-visible:control-focus">
          <CardFaceImage face={item.card.face} className="h-7 max-w-7 artwork-lift rotate-10" />
        </span>
      </TooltipTrigger>
      <TooltipContent>{item.name}</TooltipContent>
    </Tooltip>
  );
}
