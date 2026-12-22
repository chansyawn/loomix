import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { useId, useState, type ComponentProps, type CSSProperties, type PointerEvent } from "react";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import {
  flowerCardHeight,
  flowerCardMaxWidth,
  flowerBreedingLayout,
} from "./flower-breeding-layout";
import { FlowerBreedingViewport } from "./flower-breeding-viewport";
import type { FlowerBreedingSeries } from "./model";

export const flowerBreedingSectionId = "flower-breeding";

function FlowerBreedingCard({
  name,
  media,
  rarity,
  destination,
  style,
  highlighted,
  reference = false,
}: Pick<
  ComponentProps<typeof GameplayRelationItem>,
  "name" | "media" | "rarity" | "destination"
> & {
  style: CSSProperties;
  highlighted?: boolean;
  reference?: boolean;
}) {
  const link = destination && { ...destination, "data-highlighted": highlighted || undefined };
  return (
    <div
      className={cn(
        "absolute w-max rounded-2xl bg-background *:h-full focus-within:z-10",
        reference
          ? "outline-1 -outline-offset-1 outline-border outline-dashed"
          : "-translate-x-1/2",
      )}
      style={{ ...style, height: flowerCardHeight, maxWidth: flowerCardMaxWidth }}
    >
      <GameplayRelationItem name={name} media={media} rarity={rarity} destination={link} />
    </div>
  );
}

export function FlowerBreeding({
  series,
  currentId,
}: {
  series: FlowerBreedingSeries[];
  currentId?: number;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {series.map((group) => (
        <FlowerBreedingGraph
          key={`${group.id}:${currentId}`}
          group={group}
          layout={flowerBreedingLayout(group)}
          currentId={currentId}
        />
      ))}
    </div>
  );
}

function FlowerBreedingGraph({
  group,
  layout,
  currentId,
}: {
  group: FlowerBreedingSeries;
  layout: ReturnType<typeof flowerBreedingLayout>;
  currentId?: number;
}) {
  const markerId = useId();
  const [hoveredId, setHoveredId] = useState<number>();
  if (!layout) return <p className="type-body text-muted-foreground">{m.breeding_graph_error()}</p>;

  const parentIds = new Set(
    group.recipes
      .filter(({ productItemId }) => productItemId === hoveredId)
      .flatMap(({ parentItemIds }) => parentItemIds),
  );
  const members = new Map(group.members.map((flower) => [flower.id, flower]));

  function destinationFor(id: number) {
    return {
      ...omnidexEntryLocation({ id }),
      onPointerEnter: (event: PointerEvent<HTMLAnchorElement>) => {
        if (event.pointerType !== "touch") setHoveredId(id);
      },
      onPointerLeave: () => setHoveredId(undefined),
      onFocus: () => setHoveredId(id),
      onBlur: () => setHoveredId(undefined),
    };
  }

  return (
    <div className="min-w-0 overflow-hidden card-panel">
      <FlowerBreedingViewport
        width={layout.width}
        height={layout.height}
        label={m.flower_tree({ name: group.name })}
      >
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          width={layout.width}
          height={layout.height}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <defs>
            <marker
              id={markerId}
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 2 1 L 6 4 L 2 7" stroke="currentColor" className="text-border" />
            </marker>
          </defs>
          {layout.links.map(({ junction, inputs, referenceStem, outputPath }) => (
            <g
              key={`${junction.x}:${junction.y}`}
              className="text-border opacity-65"
              stroke="currentColor"
              strokeWidth={1.3}
            >
              {inputs.map(({ id, path }) => (
                <path key={id} d={path} strokeLinecap="butt" />
              ))}
              {referenceStem && (
                <path d={referenceStem} strokeDasharray="2 2" strokeLinecap="butt" />
              )}
              <path d={outputPath} markerEnd={`url(#${markerId})`} />
            </g>
          ))}
        </svg>
        {layout.nodes.map(({ id, centerX, y }) => {
          const { image, name } = members.get(id)!;
          const current = id === currentId;
          const parents = group.recipes
            .filter(({ productItemId }) => productItemId === id)
            .map(({ parentItemIds: [first, second] }) => {
              const firstName = members.get(first)!.name;
              return first === second
                ? `${firstName} ×2`
                : m.flower_parents({ first: firstName, second: members.get(second)!.name });
            });
          return (
            <FlowerBreedingCard
              key={id}
              name={name}
              media={image}
              rarity={members.get(id)!.rarity}
              destination={{
                ...destinationFor(id),
                "aria-current": current ? "page" : undefined,
                "aria-description": parents.length
                  ? m.flower_parent_combinations({ parents: parents.join(` ${m.operator_or()} `) })
                  : undefined,
              }}
              style={{ left: centerX, top: y }}
              highlighted={parentIds.has(id)}
            />
          );
        })}
        {layout.links.map(({ junction, label, references, productItemId }) => (
          <div key={`${junction.x}:${junction.y}`}>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute flex size-5 -translate-1/2 items-center justify-center rounded-full border border-border bg-background type-caption text-muted-foreground"
              style={{ left: junction.x, top: junction.y }}
            >
              {label}
            </span>
            {references.map(({ id, edgeX }) => {
              const { image, name } = members.get(id)!;
              return (
                <FlowerBreedingCard
                  key={id}
                  reference
                  name={name}
                  media={image}
                  rarity={members.get(id)!.rarity}
                  destination={{
                    ...destinationFor(id),
                    "aria-label": m.flower_parent({ name }),
                  }}
                  style={{
                    ...(edgeX < junction.x ? { right: layout.width - edgeX } : { left: edgeX }),
                    top: junction.y - flowerCardHeight / 2,
                  }}
                  highlighted={hoveredId === productItemId}
                />
              );
            })}
          </div>
        ))}
      </FlowerBreedingViewport>
    </div>
  );
}
