import { useId, useState, type CSSProperties } from "react";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { ResourceImage } from "@/features/resources/resource-image";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { cn } from "@/ui/lib/utils";
import type { BreedingLayout } from "./flower-breeding-layout";
import type { Flower } from "./flower-lineage";
import type { FlowerBreedingSeries } from "./model";

function FlowerArtwork({ flower, reference }: { flower: Flower; reference: boolean }) {
  const { stockImage, budImage } = flower;
  if (!stockImage && !budImage)
    return (
      <ItemSticker
        item={flower}
        compact={false}
        interactive
        className={reference ? "size-6 @lg/chart:size-8" : "size-11 @lg/chart:size-14"}
      />
    );
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative isolate block aspect-3/2 max-w-full shrink-0",
        reference ? "w-15 @lg/chart:w-20" : "w-22 @lg/chart:w-28",
      )}
    >
      <span data-rarity={flower.rarity} data-wide className="item-display-base artwork-bloom" />
      <ResourceImage
        image={stockImage ?? flower.image}
        variant="sticker"
        alt=""
        className="absolute top-0 left-1/2 z-10 w-[54%] -translate-x-1/2 artwork-lift p-0.5"
      />
      {stockImage && flower.image && (
        <ResourceImage
          image={flower.image}
          variant="sticker"
          alt=""
          className="absolute bottom-0 left-0 w-2/5 artwork-lift"
        />
      )}
      {budImage && (
        <ResourceImage
          image={budImage}
          variant="sticker"
          alt=""
          className="absolute right-0 bottom-0 w-2/5 artwork-lift"
        />
      )}
    </span>
  );
}

function FlowerNode({
  flower,
  style,
  current,
  target,
  highlighted,
  reference = false,
  description,
  onHoverChange,
  onFocusChange,
}: {
  flower: Flower;
  style: CSSProperties;
  current: boolean;
  target?: boolean;
  highlighted: boolean;
  reference?: boolean;
  description?: string;
  onHoverChange: (id?: number) => void;
  onFocusChange: (id?: number) => void;
}) {
  const rarity =
    flower.rarity === null ? undefined : m.rarity_label({ rarity: rarityNames[flower.rarity]() });
  const details = [target && m.target_flower_color(), rarity, description].filter(Boolean);
  return (
    <OverflowTooltip>
      <EntryLink
        {...omnidexEntryLocation(flower)}
        aria-current={current ? "page" : undefined}
        aria-label={reference ? m.flower_parent({ name: flower.name }) : flower.name}
        aria-description={details.join(" · ") || undefined}
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch" && !event.buttons) onHoverChange(flower.id);
        }}
        onPointerLeave={() => onHoverChange()}
        onFocus={({ currentTarget }) => {
          if (!currentTarget.matches(":focus-visible")) return;
          onHoverChange();
          onFocusChange(flower.id);
        }}
        onBlur={() => onFocusChange()}
        className={cn(
          "group absolute flex flex-col items-center rounded-xl text-center type-caption text-balance [hyphenate-limit-chars:12_4_4] focus-visible:z-10 focus-visible:control-focus",
          reference ? "justify-center gap-0.5" : "gap-1 @lg/chart:type-name",
        )}
        style={style}
      >
        <FlowerArtwork flower={flower} reference={reference} />
        <span className="max-w-full min-w-0">
          <OverflowText fullText={flower.name}>
            <span
              className={cn(
                "link-label",
                highlighted && "text-link",
                target && "journal-marker",
                current && "font-bold",
              )}
            >
              {flower.name}
            </span>
          </OverflowText>
        </span>
      </EntryLink>
    </OverflowTooltip>
  );
}

function Connections({ layout, active }: { layout: BreedingLayout; active?: number }) {
  const markerId = useId();
  const activeMarkerId = useId();
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      preserveAspectRatio="none"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        {[markerId, activeMarkerId].map((id) => (
          <marker
            key={id}
            id={id}
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
            className={id === activeMarkerId ? "text-link" : "text-muted-foreground"}
          >
            <path d="M 2 1 L 6 4 L 2 7" stroke="currentColor" />
          </marker>
        ))}
      </defs>
      {layout.links.map(({ junction, inputs, referenceStem, outputPath, productItemId }) => (
        <g
          key={`${junction.x}:${junction.y}`}
          className={active === productItemId ? "text-link" : "text-muted-foreground"}
          stroke="currentColor"
          strokeWidth={active === productItemId ? 2 : 1.25}
        >
          {inputs.map(({ id, path }) => (
            <path key={id} d={path} strokeLinecap="butt" />
          ))}
          {referenceStem && <path d={referenceStem} strokeDasharray="2 3" />}
          <path
            d={outputPath}
            markerEnd={`url(#${active === productItemId ? activeMarkerId : markerId})`}
          />
        </g>
      ))}
    </svg>
  );
}

export function FlowerBreedingGraph({
  group,
  layout,
  currentId,
  targetId,
}: {
  group: FlowerBreedingSeries;
  layout: BreedingLayout;
  currentId?: number;
  targetId?: number;
}) {
  const [hovered, setHovered] = useState<number>();
  const [focused, setFocused] = useState<number>();
  const active = hovered ?? focused;
  const members = new Map(group.members.map((flower) => [flower.id, flower]));
  const highlighted = new Set(
    layout.links
      .filter((link) => link.productItemId === active)
      .flatMap((link) => link.inputs.map(({ id }) => id)),
  );
  const { cardWidth, cardHeight, referenceWidth, referenceHeight } = layout;
  const horizontal = (value: number) => `${(value / layout.width) * 100}%`;
  const vertical = (value: number) => `${(value / layout.height) * 100}%`;
  return (
    <>
      <Connections layout={layout} active={active} />
      {layout.nodes.map(({ id, centerX, y }) => {
        const combinations = group.recipes
          .filter(({ productItemId }) => productItemId === id)
          .map(({ parentItemIds: [first, second] }) => {
            const firstName = members.get(first)!.name;
            return first === second
              ? `${firstName} ×2`
              : m.flower_parents({ first: firstName, second: members.get(second)!.name });
          });
        return (
          <FlowerNode
            key={id}
            flower={members.get(id)!}
            current={currentId === id}
            target={targetId === id}
            highlighted={highlighted.has(id)}
            description={
              combinations.length
                ? m.flower_parent_combinations({
                    parents: combinations.join(` ${m.operator_or()} `),
                  })
                : undefined
            }
            onHoverChange={setHovered}
            onFocusChange={setFocused}
            style={{
              left: horizontal(centerX - cardWidth / 2),
              top: vertical(y),
              width: horizontal(cardWidth),
              height: vertical(cardHeight),
            }}
          />
        );
      })}
      {layout.links.map(({ junction, label, references, productItemId }) => (
        <div key={`${junction.x}:${junction.y}`}>
          {(references.length > 0 || label === "×2") && (
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute flex h-5 -translate-1/2 items-center rounded-full bg-muted px-1 type-caption tabular-nums",
                active === productItemId && "text-link",
              )}
              style={{ left: horizontal(junction.x), top: vertical(junction.y) }}
            >
              {label}
            </span>
          )}
          {references.map(({ id, edgeX }) => (
            <FlowerNode
              key={id}
              flower={members.get(id)!}
              reference
              current={currentId === id}
              highlighted={active === productItemId}
              onHoverChange={setHovered}
              onFocusChange={setFocused}
              style={{
                left: horizontal(edgeX < junction.x ? edgeX - referenceWidth : edgeX),
                top: vertical(junction.y - referenceHeight / 2),
                width: horizontal(referenceWidth),
                height: vertical(referenceHeight),
              }}
            />
          ))}
        </div>
      ))}
    </>
  );
}
