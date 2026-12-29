import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { relationGrid } from "@/features/entry-relations/grid";
import { EntryLink } from "@/features/entry-relations/links";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { ItemWithCornerSticker } from "@/features/omnidex/display/item-with-corner-sticker";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { ResourcePhoto } from "@/features/resources/resource-image";
import { exclusiveAnchor, ExclusiveLink } from "./exclusive-link";
import { hintLabels } from "@/features/omnidex/acquisition-hints";
import { commonHintId, type NeighborRewards } from "./reward-data";
import { Keepsakes } from "./keepsakes";

type Furniture = NonNullable<NonNullable<NeighborRewards["exclusive"]>["furniture"]>;

function CompanionGifts({ furniture: { set, members } }: { furniture: Furniture }) {
  const giftHint = commonHintId(members.map(({ item }) => item));
  const cardHint = commonHintId(members.flatMap(({ cards }) => cards));
  return (
    <div className="grid min-w-0 gap-3">
      <EntryLink
        {...omnidexEntryLocation(set)}
        id={exclusiveAnchor(set.id)}
        data-anchor-highlight=""
        className="group flex w-fit max-w-full items-center gap-3 rounded-lg focus-visible:control-focus"
      >
        <span className="aspect-2/1 w-24 shrink-0 artwork-lift @sm:w-32">
          <ResourcePhoto image={set.image} alt="" />
        </span>
        <span className="grid min-w-0 gap-0.5 wrap-anywhere">
          <span className="type-title link-label">{set.name}</span>
          <span className="type-caption text-muted-foreground">
            {m.collection_size({ count: members.length })}
          </span>
        </span>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground group-hover:text-link"
        />
      </EntryLink>
      <ul className={relationGrid.members}>
        {members.map(({ item, cards }) => (
          <li key={item.id} data-anchor-context="" className="text-center">
            <ItemWithCornerSticker
              sticker={cards.length === 1 ? cards[0] : undefined}
              anchorId={cards.length === 1 ? exclusiveAnchor(cards[0].id) : undefined}
            >
              <div
                id={exclusiveAnchor(item.id)}
                tabIndex={-1}
                data-anchor-highlight=""
                className="rounded-lg"
              >
                <ItemDisplayCard item={item} variant="member" />
              </div>
            </ItemWithCornerSticker>
            {cards.length > 1 && (
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {cards.map((card) => (
                  <ExclusiveLink key={card.id} item={card} />
                ))}
              </div>
            )}
            {hintLabels(item.hints?.filter(({ sourceId }) => sourceId !== giftHint)).map((hint) => (
              <p key={hint} className="mt-1 type-caption wrap-anywhere text-muted-foreground">
                {m.nav_furniture()} · {hint}
              </p>
            ))}
            {hintLabels(
              cards.flatMap(
                (card) => card.hints?.filter(({ sourceId }) => sourceId !== cardHint) ?? [],
              ),
            ).map((hint) => (
              <p key={hint} className="mt-1 type-caption wrap-anywhere text-muted-foreground">
                {m.inspo_card()} · {hint}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function neighborRewardSections(
  { keepsakes, exclusive }: NeighborRewards,
  name: string,
): DetailSection[] {
  const sections: DetailSection[] = [];
  const furniture = exclusive?.furniture;
  if (furniture)
    sections.push({
      id: "companion-gifts",
      title: m.companion_gifts(),
      hint: m.companion_hint(),
      content: <CompanionGifts furniture={furniture} />,
    });
  if (keepsakes.length)
    sections.push({
      id: "keepsakes",
      title: m.neighbor_keepsakes(),
      content: <Keepsakes entries={keepsakes} name={name} />,
    });
  return sections;
}
