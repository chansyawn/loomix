import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { m } from "@/paraglide/messages.js";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { SearchInput } from "@/ui/components/search-input";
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
      name={item.name}
      media={cardFaceMedia(item.image, item.card?.face)}
      note={destination ? undefined : m.no_entry()}
      quantity={quantity}
      variant={quantity === undefined ? "default" : "inline"}
      destination={destination}
    />
  );
}

function PlacementNotes({ requirement, position }: { requirement: Requirement; position: number }) {
  const { target, quantity, examples, sizeLabel, support, instructions } = requirement;
  const duplicate =
    target.kind === "item" &&
    examples.length === 1 &&
    examples[0].item.id === target.item?.id &&
    examples[0].quantity === quantity;
  if ((!examples.length || duplicate) && !sizeLabel && !support && !instructions.length)
    return null;
  return (
    <div className="col-span-full flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs/5 wrap-anywhere text-muted-foreground @xl:col-span-1 @xl:col-start-2 @xl:row-start-1 @xl:gap-x-4 @xl:text-sm/6 [&_a]:relative">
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
        <p id={gameplayAnchor("vignette-support", position)}>{m.put_on_support({ support })}</p>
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
      results.set(
        index + 1,
        search ? target.matches.filter((item) => matches(item.name)) : target.matches,
      );
  }
  const expansion = useGameplayAccordion("requirement", positions, keyword, results);
  return (
    <div className="grid min-w-0 gap-2">
      {results.size > 0 && (
        <SearchInput
          ariaLabel={m.item_search_name()}
          placeholder={m.item_search_name()}
          value={keyword}
          onValueChange={setKeyword}
        />
      )}
      <Accordion multiple className="@container" {...expansion}>
        {requirements.map((requirement, index) => {
          const { target, quantity } = requirement;
          const position = index + 1;
          const anchor = gameplayAnchor("requirement", position);
          const items = results.get(position);
          const row = (
            <div className="relative grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-2 text-sm has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-ring has-[button:focus-visible]:ring-inset @xl:grid-cols-[30%_minmax(0,1fr)_auto]">
              <div className="flex min-w-0 items-center gap-2 font-medium wrap-anywhere">
                {target.kind === "item" && target.item ? (
                  <PlacementItem item={target.item} quantity={quantity} />
                ) : (
                  <>
                    {target.kind === "tags" ? target.name : m.unknown_item()}
                    <RelationQuantity value={quantity} />
                  </>
                )}
              </div>
              {target.kind === "tags" && (
                <div className="-col-start-2 row-start-1 text-xs text-muted-foreground tabular-nums">
                  {items ? (
                    <AccordionTrigger className="static -my-2 -me-4 items-center after:absolute after:inset-0">
                      <span className="text-xs font-normal" aria-live="polite">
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
              <PlacementNotes requirement={requirement} position={position} />
            </div>
          );
          if (target.kind === "item" || !items)
            return (
              <div id={anchor} key={anchor} className="not-last:border-b">
                {row}
              </div>
            );
          return (
            <AccordionItem key={anchor} id={anchor} value={anchor}>
              {row}
              <AccordionContent>
                {items.length ? (
                  <ul
                    aria-label={m.matching_items_label({ label: target.name })}
                    tabIndex={0}
                    className="grid max-h-80 grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-2 overflow-y-auto overscroll-contain rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {items.map((item) => (
                      <li key={item.id} className="min-w-0">
                        <PlacementItem item={item} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {m.list_no_matches({ title: m.search_item() })}
                  </p>
                )}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
