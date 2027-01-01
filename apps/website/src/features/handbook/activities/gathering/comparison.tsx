import type { GatheringGroup } from "@loomix/schema/website-resources";
import { ChevronDownIcon } from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";
import {
  GameplayRelationItem,
  RelationQuantity,
} from "@/features/entry-relations/gameplay-relation-item";
import { RewardLink } from "@/features/entry-relations/reward-item";
import { formatProbability } from "@/features/localization/probability";
import {
  itemLocation,
  omnidexEntryLocation,
  plantDropsAnchor,
} from "@/features/omnidex/entry-location";
import { ComparisonTable } from "@/features/wiki-pages/comparison-table";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { activityLabels } from "../model";
import { RewardItems } from "../reward-items";
import { gatheringAnchor } from "./location";
import { gatheringCondition, gatheringTitle } from "./labels";
import { gatheringRewards, type GatheringReward } from "./search";

function Target({
  group,
  showCount,
  showImage,
}: {
  group: GatheringGroup;
  showCount: boolean;
  showImage: boolean;
}) {
  if (group.activity === "digging") return null;
  return (
    <div data-activity-anchor={gatheringAnchor(group)} className="min-w-0 scroll-mt-3">
      <GameplayRelationItem
        layout="primary"
        lines="all"
        itemId={group.id}
        name={group.name}
        media={showImage ? group.image : undefined}
        rarity={null}
        note={showCount ? gatheringCondition(group) : undefined}
        destination={
          group.activity === "felling"
            ? { ...omnidexEntryLocation(group), hash: plantDropsAnchor }
            : undefined
        }
      />
    </div>
  );
}

function materialCell(items: GatheringReward[], named = false) {
  if (!items.length) return null;
  return (
    <div className="grid min-w-0 gap-1">
      {items.map((item) => {
        const key = `${item.id}-${item.quantity}`;
        const probability =
          item.probability === null ? undefined : formatProbability(item.probability);
        const quantity =
          item.quantity === 1 && item.probability !== null ? undefined : item.quantity;
        if (named) {
          return (
            <RewardLink
              key={key}
              item={item}
              layout="inline"
              quantity={quantity}
              note={probability}
            />
          );
        }
        return (
          <EntryLink
            key={key}
            {...itemLocation(item)}
            className="chapter-link w-fit flex-wrap tabular-nums @max-xl/table:gap-y-0"
          >
            <span className="me-1 type-caption text-muted-foreground @xl/table:sr-only">
              {item.name}
            </span>
            {quantity !== undefined && <RelationQuantity value={quantity} />}
            {probability}
          </EntryLink>
        );
      })}
    </div>
  );
}

export type CardExpansion = {
  rows: Record<string, boolean>;
  onChange: (key: string, open: boolean) => void;
};

export function GatheringComparison({
  groups,
  common,
  selected,
  expansion,
  showCount,
}: {
  groups: GatheringGroup[];
  common: GatheringReward[];
  selected?: GatheringReward;
  expansion: CardExpansion;
  showCount: boolean;
}) {
  const first = groups[0]!;
  const showImage = groups.some((group) => "image" in group && group.image);
  const shared = new Set(common.map(({ id }) => id));
  const rows = groups.map((group) => {
    const { materials, cards } = gatheringRewards(group, selected?.id);
    return { group, materials: materials.filter((item) => !shared.has(item.id)), cards };
  });
  rows.sort((a, b) => Number(b.cards.length > 0) - Number(a.cards.length > 0));
  const showCards = rows.some(({ cards }) => cards.length > 0);
  type Row = (typeof rows)[number];
  function expansionKey(group: GatheringGroup) {
    return `${group.activity}-${group.id}-${selected?.id ?? ""}`;
  }
  function isExpanded(group: GatheringGroup) {
    return expansion.rows[expansionKey(group)] ?? !!selected?.card;
  }
  function cards({ group, cards }: Row) {
    if (!cards.length) return null;
    const open = isExpanded(group);
    const label = `${gatheringTitle(group)} · ${m.inspo_card()}`;
    return (
      <Button
        size="sm"
        className="-ms-2"
        aria-expanded={open}
        aria-controls={open ? `cards-${group.id}` : undefined}
        aria-label={
          open ? m.collapse_group({ label }) : m.entry_more({ label, count: cards.length })
        }
        onClick={() => expansion.onChange(expansionKey(group), !open)}
      >
        <span className="tabular-nums">{cards.length}</span>
        <ChevronDownIcon aria-hidden className="group-aria-expanded/button:rotate-180" />
      </Button>
    );
  }
  return (
    <ComparisonTable
      label={activityLabels[first.activity]()}
      align="middle"
      rows={rows}
      getKey={({ group }) => group.id}
      identity={{
        label: first.activity === "felling" ? m.handbook_tree() : m.starsea_deposits(),
        width: showCards ? "23%" : "27%",
        render: ({ group }) => <Target group={group} showCount={showCount} showImage={showImage} />,
      }}
      columns={[
        ...common.map((item) => ({
          label: item.name,
          shortLabel: null,
          paired: true,
          width: showCards ? "14%" : "18%",
          render: ({ group }: Row) =>
            materialCell(group.rewards.filter(({ id }) => id === item.id)),
        })),
        {
          label: common.length ? m.handbook_other_materials() : m.materials(),
          shortLabel: null,
          paired: ({ cards }) => cards.length > 0,
          render: ({ materials }) => materialCell(materials, true),
        },
        ...(showCards
          ? [{ label: m.inspo_card(), paired: true, width: "15%", render: cards }]
          : []),
      ]}
      details={({ group, cards }) =>
        cards.length > 0 &&
        isExpanded(group) && (
          <div id={`cards-${group.id}`} className="@container px-1">
            <RewardItems items={cards} />
          </div>
        )
      }
    />
  );
}
