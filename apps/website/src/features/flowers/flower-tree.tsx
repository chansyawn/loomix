import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { m } from "@/paraglide/messages.js";
import { EntryLink, linkPressProps } from "@/features/entry-relations/links";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { cardLift, cardTitle } from "@/features/wiki-pages/list-page/card-styles";
import { cn } from "@/ui/lib/utils";
import type { FlowerBranch, Flower } from "./lineage";

function leafCount(node: FlowerBranch): number {
  return node.parents.reduce((total, branch) => total + leafCount(branch), 0) || 1;
}

export function FlowerTree({ tree }: { tree: FlowerBranch }) {
  const viewport = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const center = () => {
      if (!element.matches(":focus-within"))
        element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2;
    };
    const observer = new ResizeObserver(center);
    observer.observe(element);
    center();
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={viewport}
      role="region"
      aria-label={m.flower_tree({ name: tree.flower.name })}
      className="overflow-x-auto overscroll-x-contain"
    >
      <div
        className="breeding-tree mx-auto w-max p-1"
        style={{ "--leaf-count": leafCount(tree) } as CSSProperties}
      >
        <Branch node={tree} target />
      </div>
    </div>
  );
}

function Branch({
  node,
  target,
  doubled,
}: {
  node: FlowerBranch;
  target?: boolean;
  doubled?: boolean;
}) {
  const { flower, parents } = node;
  const [first, second] = parents;
  const description =
    first &&
    m.flower_parent_combinations({
      parents: second
        ? m.flower_parents({ first: first.flower.name, second: second.flower.name })
        : `${first.flower.name} ×2`,
    });
  return (
    <div data-branch="">
      {first && (
        <div data-parents="">
          {parents.map((parent) => (
            <Branch key={parent.flower.id} node={parent} doubled={!second} />
          ))}
        </div>
      )}
      <EntryLink
        {...omnidexEntryLocation(flower)}
        {...linkPressProps}
        aria-description={description}
        data-target={target || undefined}
        className="group relative flex flex-col items-center gap-1 rounded-xl text-center text-balance wrap-anywhere hyphens-auto [hyphenate-limit-chars:12_4_4] focus-visible:control-focus"
      >
        {target ? (
          <ItemSticker item={flower} className={cn("size-20 @max-sm/page:size-16", cardLift)} />
        ) : (
          <ResourceImage
            image={flower.image}
            alt=""
            variant="sticker"
            className={cn("size-14 @max-sm/page:size-11", cardLift)}
          />
        )}
        {doubled && (
          <span className="absolute inset-e-0 top-0 rounded-full bg-muted px-1 type-caption tabular-nums">
            ×2
          </span>
        )}
        <span
          className={cn(
            cardTitle,
            target ? "journal-marker type-title" : "type-name @max-sm/page:type-caption",
          )}
        >
          {flower.name}
        </span>
      </EntryLink>
    </div>
  );
}

export function SourceFlowers({ flowers }: { flowers: Flower[] }) {
  return (
    <section className="journal-stitch relative flex w-fit max-w-full flex-wrap items-center justify-center gap-x-5 gap-y-2 self-center card-panel">
      <h2 className="type-name wrap-anywhere">{m.base_flower_colors()}</h2>
      <ul className="flex min-w-0 flex-wrap items-center justify-center gap-x-4 gap-y-1">
        {flowers.map((flower) => (
          <li key={flower.id} className="min-w-0">
            <GameplayRelationItem
              variant="inline"
              name={flower.name}
              media={flower.image}
              rarity={flower.rarity}
              destination={omnidexEntryLocation(flower)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
