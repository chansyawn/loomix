import { neighborRewardLevels } from "@loomix/schema/neighbors";
import { ChevronRightIcon } from "lucide-react";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { rewardTitleForms } from "@/features/entry-relations/reward-title";
import { ItemWithCornerSticker } from "@/features/omnidex/display/item-with-corner-sticker";
import { DetailSectionLink } from "@/features/wiki-pages/detail-page/use-detail-toc";
import { m } from "@/paraglide/messages.js";
import type { NeighborDetail } from "./data";
import { exclusiveAnchor, ExclusiveLink } from "./exclusive-link";
import type { NeighborRewards } from "./reward-data";

type Exclusive = NonNullable<NeighborRewards["exclusive"]>;

function BondTitle({ titles }: Pick<Exclusive, "titles">) {
  const prefix = titles.find((part) => part.displayKind === "titlePrefix");
  const suffix = titles.find((part) => part.displayKind === "titleSuffix");
  if (!prefix || !suffix || titles.length !== 2)
    return titles.map((title) => <ExclusiveLink key={title.id} item={title} />);

  const name = rewardTitleForms(m.neighbor_title({ prefix: prefix.name, suffix: suffix.name }));
  return (
    <span
      id={exclusiveAnchor(prefix.id)}
      tabIndex={-1}
      data-anchor-highlight=""
      className="inline-flex max-w-full items-center"
    >
      <span
        id={exclusiveAnchor(suffix.id)}
        tabIndex={-1}
        data-anchor-highlight=""
        className="inline-flex min-w-0"
      >
        <GameplayRelationItem
          layout="primary"
          lines="all"
          name={name}
          media={suffix.image ?? prefix.image}
          rarity={suffix.rarity}
        />
      </span>
    </span>
  );
}

export function renderBondRewards(
  { level, unlocks }: NeighborDetail["bondLevels"][number],
  exclusive: NeighborRewards["exclusive"],
) {
  const abilities = unlocks.filter((unlock) => unlock.personal);
  const cards = level === neighborRewardLevels.inspoCard && exclusive?.furniture;
  const recipe = level === neighborRewardLevels.recipe && exclusive?.recipe;
  const clothing = level === neighborRewardLevels.clothing ? exclusive?.clothing : null;
  const titles = level === neighborRewardLevels.title ? exclusive?.titles : null;
  if (!abilities.length && !cards && !recipe && !clothing?.length && !titles?.length) return null;
  return (
    <ul className="grid min-w-0 gap-1.5">
      {abilities.map((ability, index) => (
        <li key={index} className="grid gap-0.5">
          <span className="type-name">{ability.name ?? m.unnamed_ability()}</span>
          {ability.description && <p className="text-muted-foreground">{ability.description}</p>}
          {ability.additionalRequirement && <p>{ability.additionalRequirement.description}</p>}
        </li>
      ))}
      {cards && (
        <li>
          <DetailSectionLink
            section="companion-gifts"
            className="chapter-link @min-[36rem]/table:min-h-6"
          >
            {m.companion_gifts()}
            <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0" />
          </DetailSectionLink>
          <p className="type-caption text-muted-foreground">{m.bond_card_event()}</p>
        </li>
      )}
      {recipe && (
        <li>
          <ItemWithCornerSticker
            sticker={recipe.card}
            anchorId={exclusiveAnchor(recipe.card.id)}
            layout="inline"
            showLinkTooltip={false}
          >
            <ExclusiveLink item={recipe.dish} />
          </ItemWithCornerSticker>
        </li>
      )}
      {titles && titles.length > 0 && (
        <li className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          <BondTitle titles={titles} />
        </li>
      )}
      {clothing && clothing.length > 0 && (
        <li className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          {clothing.map((item) => (
            <ExclusiveLink key={item.id} item={item} />
          ))}
        </li>
      )}
    </ul>
  );
}
