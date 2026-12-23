import { dyeFlowerQuantity } from "@loomix/schema/hair-dyeing";
import { ArrowRightIcon, CheckIcon, PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { RelationQuantity } from "@/features/entry-relations/gameplay-relation-item";
import { EntryLink } from "@/features/entry-relations/links";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { cn } from "@/ui/lib/utils";
import type { DyeFlower, DyeGroup, FlowerDyeing, MatchedFlower } from "./model";
import { MatchColor, ShadeSamples } from "./palette";

export function revealSelection(list: HTMLDivElement | null) {
  if (!list || list.scrollHeight <= list.clientHeight) return;
  const selected = list.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (selected && selected.offsetTop + selected.offsetHeight > list.clientHeight) {
    list.scrollTop = selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;
  }
}

export function FlowerQuantity({ flower }: { flower: Pick<DyeFlower, "rarity"> }) {
  const quantity = dyeFlowerQuantity(flower.rarity);
  return quantity && <RelationQuantity value={quantity} />;
}

export function FlowerChoice({
  data,
  flower,
  selected,
  disabled,
  onSelect,
}: {
  data?: FlowerDyeing;
  flower: MatchedFlower;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <OverflowTooltip>
      <button
        type="button"
        className="group control-row grid min-h-14 min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 rounded-xl px-2 py-1 text-start focus-visible:control-focus-inset disabled:pointer-events-none disabled:opacity-50 @max-sm/duo:min-h-16 @max-sm/duo:grid-cols-[auto_minmax(0,1fr)] @max-sm/duo:gap-x-1 @max-sm/duo:px-1"
        aria-pressed={selected}
        disabled={disabled}
        onClick={onSelect}
      >
        <span className="relative @max-sm/duo:row-span-2">
          <ItemSticker item={flower} interactive className="size-10 @max-sm/duo:size-9" />
          {selected && (
            <CheckIcon
              aria-hidden="true"
              className="absolute inset-e-0 bottom-0 size-4 rounded-full bg-primary p-0.5 text-primary-foreground"
            />
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5 @max-sm/duo:self-end">
          <span className="type-name">
            <OverflowText>{flower.name}</OverflowText>
          </span>
          {data && (
            <span className="type-caption text-muted-foreground">
              {disabled ? m.dye_incompatible() : <MatchColor data={data} tag={flower.tag} />}
            </span>
          )}
        </span>
        <span className="@max-sm/duo:self-start">
          <FlowerQuantity flower={flower} />
        </span>
      </button>
    </OverflowTooltip>
  );
}

export function FlowerSample({ flower }: { flower: MatchedFlower }) {
  return (
    <>
      <ItemSticker
        item={flower}
        compact={false}
        interactive
        className="size-14 @sm/formula:size-18"
      />
      <span className="flex max-w-full flex-wrap items-baseline justify-center gap-x-1 type-name @max-sm/formula:flex-col @max-sm/formula:items-center">
        <span className="min-w-0 link-label">
          <OverflowText>{flower.name}</OverflowText>
        </span>
        <FlowerQuantity flower={flower} />
      </span>
    </>
  );
}

export function FlowerSampleLink({ flower }: { flower: MatchedFlower }) {
  const destination = relatedItemLocation(flower);
  const layout = "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-1";
  return destination ? (
    <OverflowTooltip>
      <EntryLink {...destination} className={cn(layout, "group focus-visible:control-focus")}>
        <FlowerSample flower={flower} />
      </EntryLink>
    </OverflowTooltip>
  ) : (
    <span className={layout}>
      <FlowerSample flower={flower} />
    </span>
  );
}

export function DyeFormula({
  group,
  first,
  second,
  showPlus = true,
}: {
  group: DyeGroup;
  first: ReactNode;
  second?: ReactNode;
  showPlus?: boolean;
}) {
  return (
    <div className="@container/formula flex shrink-0 items-center justify-evenly gap-1 text-center">
      {first}
      {second && (
        <>
          <PlusIcon
            className={cn("size-4 shrink-0 text-muted-foreground", !showPlus && "invisible")}
            aria-hidden="true"
          />
          {second}
        </>
      )}
      <ArrowRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div role="status" className="flex min-w-0 flex-1 flex-col items-center gap-1 wrap-anywhere">
        <ShadeSamples group={group} className="mb-1 max-w-36 @sm/formula:h-8" />
        <span className="type-name">{group.name}</span>
        <span className="type-caption text-muted-foreground">{m.dye_random_shade()}</span>
      </div>
    </div>
  );
}
