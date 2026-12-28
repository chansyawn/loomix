import type { GatheringGroup } from "@loomix/schema/website-resources";
import { ChevronDownIcon } from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";
import { RelationQuantity } from "@/features/entry-relations/gameplay-relation-item";
import { formatProbability } from "@/features/localization/probability";
import {
  itemLocation,
  omnidexEntryLocation,
  plantDropsAnchor,
} from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { RewardItems } from "../reward-items";
import { gatheringAnchor } from "./location";
import { gatheringCondition, gatheringTitle } from "./labels";
import { DropChance } from "./rewards";
import { gatheringRewards, type GatheringReward } from "./search";

function Target({ group, showCount }: { group: GatheringGroup; showCount: boolean }) {
  if (group.activity === "digging") return null;
  const title = (
    <>
      {group.image && (
        <ResourceImage image={group.image} alt="" variant="sticker" className="size-8 shrink-0" />
      )}
      {group.name}
    </>
  );
  return (
    <div data-activity-anchor={gatheringAnchor(group)} className="grid min-w-0 scroll-mt-3 gap-1">
      {group.activity === "felling" ? (
        <EntryLink
          {...omnidexEntryLocation(group)}
          hash={plantDropsAnchor}
          className="control-row -mx-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-lg px-1.5 link-label"
        >
          {title}
        </EntryLink>
      ) : (
        <span className="inline-flex items-center gap-1.5">{title}</span>
      )}
      {showCount && (
        <span className="type-caption text-muted-foreground">{gatheringCondition(group)}</span>
      )}
    </div>
  );
}

function MaterialCell({ items, named }: { items: GatheringReward[]; named?: boolean }) {
  return (
    <div className="grid min-w-0 gap-1">
      {items.map((item) => (
        <EntryLink
          key={`${item.id}-${item.quantity}`}
          {...itemLocation(item)}
          className="control-row -mx-1.5 inline-flex min-h-8 w-fit flex-wrap items-center gap-x-1.5 rounded-lg px-1.5 tabular-nums"
        >
          {named ? (
            <span className="flex min-w-0 items-center gap-1.5 link-label">
              <ResourceImage
                image={item.image}
                alt=""
                variant="sticker"
                className="size-6 shrink-0"
              />
              {item.name}
            </span>
          ) : (
            <span className="sr-only">{item.name}</span>
          )}
          {(item.quantity !== 1 || item.probability === null) && (
            <RelationQuantity value={item.quantity} />
          )}
          {item.probability !== null && (
            <span className={named ? "type-caption text-muted-foreground" : "link-label"}>
              {formatProbability(item.probability)}
            </span>
          )}
        </EntryLink>
      ))}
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
  showCards,
  showCount,
  explain,
}: {
  groups: GatheringGroup[];
  common: GatheringReward[];
  selected?: GatheringReward;
  expansion: CardExpansion;
  showCards: boolean;
  showCount: boolean;
  explain: boolean;
}) {
  const first = groups[0]!;
  const shared = new Set(common.map(({ id }) => id));
  const rows = groups.map((group) => {
    const { materials, cards } = gatheringRewards(group, selected?.id);
    return { group, materials: materials.filter((item) => !shared.has(item.id)), cards };
  });
  type Row = (typeof rows)[number];
  let label = m.handbook_mining();
  if (first.activity === "felling") {
    label = showCards ? m.handbook_card_trees() : m.handbook_material_trees();
  }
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
    <section className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {first.activity === "felling" && <h3 className="type-name">{label}</h3>}
        <DropChance groups={groups} explain={explain} subject={label} />
      </div>
      <DetailComparison
        label={label}
        rows={rows}
        getKey={({ group }) => group.id}
        identity={{
          label: first.activity === "felling" ? m.handbook_tree() : m.starsea_deposits(),
          width: showCards ? "23%" : "27%",
          render: ({ group }) => <Target group={group} showCount={showCount} />,
        }}
        columns={[
          ...common.map((item) => ({
            label: item.name,
            paired: true,
            width: showCards ? "14%" : "18%",
            render: ({ group }: Row) => {
              const items = group.rewards.filter(({ id }) => id === item.id);
              return items.length ? <MaterialCell items={items} /> : null;
            },
          })),
          {
            label: common.length ? m.handbook_other_materials() : m.materials(),
            shortLabel: null,
            paired: showCards || undefined,
            render: ({ materials }) =>
              materials.length ? <MaterialCell items={materials} named /> : null,
          },
          ...(showCards
            ? [{ label: m.inspo_card(), paired: true, width: "15%", render: cards }]
            : []),
        ]}
        details={({ group, cards }) =>
          isExpanded(group) && (
            <div id={`cards-${group.id}`} className="@container px-1">
              <RewardItems items={cards} />
            </div>
          )
        }
      />
    </section>
  );
}
