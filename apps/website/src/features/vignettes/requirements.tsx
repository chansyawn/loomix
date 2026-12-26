import { ConfirmationBadge } from "@/features/wiki-pages/confirmation-badge";
import { CandidateList, CandidatePanel } from "@/features/wiki-pages/detail-page/candidate-list";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { m } from "@/paraglide/messages.js";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { createNameMatcher } from "@/features/name-search/matcher";
import { useGameplayAccordion } from "@/features/omnidex/entry-detail/gameplay-anchors";
import { gameplayAnchor, relatedItemLocation } from "@/features/omnidex/entry-location";
import {
  GameplayRelationItem,
  RelationQuantity,
} from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import type { VignetteDetail } from "./view";

type Requirement = VignetteDetail["requirements"][number];
type DisplayItem = Extract<Requirement["target"], { kind: "tags" }>["matches"][number];

function PlacementItem({ item, quantity }: { item: DisplayItem; quantity?: number }) {
  const destination = relatedItemLocation(item);
  return (
    <GameplayRelationItem
      itemId={item.id}
      name={item.name}
      rarity={item.rarity}
      media={cardFaceMedia(item.image, item.card?.face)}
      quantity={quantity}
      layout={quantity === undefined ? "row" : "inline"}
      destination={destination}
    />
  );
}

function RequirementQuantity({ target, quantity }: Pick<Requirement, "target" | "quantity">) {
  const { configured, displayed } = quantity;
  const name = target.kind === "tags" ? target.name : (target.item?.name ?? m.unknown_item());
  const conflict = configured !== displayed;
  const item = target.kind === "item" && target.item;
  return (
    <>
      {item ? (
        <PlacementItem item={item} quantity={conflict ? undefined : displayed} />
      ) : (
        <>
          <AccordionTitle>{name}</AccordionTitle>
          {!conflict && <RelationQuantity value={displayed} />}
        </>
      )}
      {conflict && (
        <span className="relative z-1 inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 type-caption text-muted-foreground tabular-nums">
          {m.vignette_counts({ configured, displayed })}
          <ConfirmationBadge
            status="unresolved"
            subject={name}
            description={m.vignette_counts_hint()}
          />
        </span>
      )}
    </>
  );
}

function PlacementNotes({ requirement, position }: { requirement: Requirement; position: number }) {
  const { target, quantity, examples, sizeLabel, support, instructions } = requirement;
  const duplicate =
    target.kind === "item" &&
    examples.length === 1 &&
    examples[0].item.id === target.item?.id &&
    examples[0].quantity === quantity.displayed;
  if ((!examples.length || duplicate) && !sizeLabel && !support && !instructions.length)
    return null;
  return (
    <div className="col-span-full flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 type-caption wrap-anywhere text-muted-foreground @xl:flex-1 [&_a]:relative [&_a]:z-1">
      {!!examples.length && !duplicate && (
        <div className="flex min-w-0 flex-wrap items-center gap-1 @xl:gap-x-2">
          {m.example()}
          {examples.map(({ item, quantity }, index) => (
            <PlacementItem key={`${item.id}-${index}`} item={item} quantity={quantity} />
          ))}
        </div>
      )}
      {sizeLabel && (
        <p>
          {m.size()} {sizeLabel}
        </p>
      )}
      {support && (
        <p id={gameplayAnchor("vignette-support", position)} data-anchor-highlight="">
          {m.put_on_support({ support })}
        </p>
      )}
      {instructions.map((instruction) => (
        <p key={instruction}>{instruction}</p>
      ))}
    </div>
  );
}

export function VignetteRequirements({ requirements }: { requirements: Requirement[] }) {
  const [keyword, setKeyword] = useReadingState("keyword", "");
  const search = keyword.trim();
  const matches = createNameMatcher(search);
  const positions = requirements.map((_, index) => index + 1);
  const results = new Map<number, DisplayItem[]>();
  for (const [index, { target }] of requirements.entries()) {
    if (target.kind === "tags" && target.matches.length)
      results.set(index + 1, search ? target.matches.filter(matches) : target.matches);
  }
  const expansion = useGameplayAccordion("requirement", positions, keyword, results);
  const empty = m.list_no_matches({ title: m.search_item() });
  const noMatches =
    search &&
    !expansion.value.length &&
    !Array.from(results.values()).some((items) => items.length);
  return (
    <CandidatePanel
      label={results.size ? m.item_search_name() : undefined}
      keyword={keyword}
      onKeywordChange={setKeyword}
      emptyMessage={noMatches ? empty : undefined}
    >
      <Accordion multiple className="@container" {...expansion}>
        {requirements.map((requirement, index) => {
          const { target, quantity } = requirement;
          const position = index + 1;
          const anchor = gameplayAnchor("requirement", position);
          const items = results.get(position);
          const row = (
            <div
              key={anchor}
              id={anchor}
              data-anchor-highlight=""
              className="relative isolate grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2 type-body"
            >
              <div className="contents @xl:flex @xl:min-w-0 @xl:items-center @xl:gap-x-4">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere @xl:min-w-24">
                  <RequirementQuantity target={target} quantity={quantity} />
                </div>
                <PlacementNotes requirement={requirement} position={position} />
              </div>
              {target.kind === "tags" && (
                <div className="-col-start-2 row-start-1 type-caption text-muted-foreground tabular-nums">
                  {items ? (
                    <AccordionTrigger inline>
                      <span className="type-caption" aria-live="polite">
                        <span className="sr-only">
                          {m.matching_items_label({ label: target.name })}
                        </span>
                        {search && `${items.length} / `}
                        {target.matches.length}
                      </span>
                    </AccordionTrigger>
                  ) : (
                    <span>{m.matching_items()} 0</span>
                  )}
                </div>
              )}
            </div>
          );
          if (target.kind === "item" || !items) return row;
          return (
            <AccordionItem key={anchor} value={anchor}>
              {row}
              <AccordionContent>
                <CandidateList
                  anchor={anchor}
                  label={m.matching_items_label({ label: target.name })}
                  items={items}
                  searching={Boolean(search)}
                  empty={empty}
                  renderItem={(item) => <PlacementItem item={item} />}
                />
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </CandidatePanel>
  );
}
