import { hintLabels } from "../acquisition-hints";
import type { ReactNode } from "react";
import {
  GameplayRelationItem,
  RelationQuantity,
} from "@/features/entry-relations/gameplay-relation-item";
import { EntryLink } from "@/features/entry-relations/links";
import type { RewardRelations } from "@/features/entry-relations/reward-index";
import { RewardLink, Rewards } from "@/features/entry-relations/reward-item";
import { keepsakeLocation } from "@/features/neighbors/keepsakes";
import { milestoneAnchor, seasonLocation, wonderAnchor } from "@/features/seasons/search";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { m } from "@/paraglide/messages.js";
import { omnidexEntryLocation } from "../entry-location";
import { collectionRequirement, rewardsLocation } from "../rewards/labels";
import type { OmnidexDetailDocument } from "./document";
import { exclusiveSourceField } from "./exclusive-source";
import {
  acquisitionHints,
  collectionSources,
  groupKeepsakeSources,
  type CollectionSources,
  type KeepsakeSourceGroup,
} from "./reward-model";
import { rewardSections } from "./reward-sections";

function acquisitionField(anchor: string | undefined, value: ReactNode): DetailField {
  return {
    kind: "content",
    label: m.acquisition(),
    anchor,
    highlightAnchor: true,
    wide: true,
    value,
  };
}

function singleCollectionField(rewards: RewardRelations, sources: CollectionSources) {
  if (sources.total !== 1) return;
  const amount = (sources.completions ?? sources.quantities)!.min;
  const quantity = amount === 1 ? undefined : amount;
  const collection = rewards.collections?.[0];
  if (collection) {
    const { item } = collection;
    return acquisitionField(
      "reward-collections",
      <GameplayRelationItem
        layout="inline"
        name={m.complete_collection({ name: item.name })}
        media={item.image ?? undefined}
        quantity={quantity}
        destination={{ ...omnidexEntryLocation(item), hash: "completion" }}
      />,
    );
  }
  const category = rewards.categories?.[0];
  if (category)
    return acquisitionField(
      "reward-categories",
      <GameplayRelationItem
        layout="inline"
        name={collectionRequirement(category.category, category.threshold)}
        quantity={quantity}
        destination={rewardsLocation("categories", category.id)}
      />,
    );
  const milestone = rewards.milestones?.[0];
  if (!milestone) return;
  const { tier, season } = milestone;
  const condition = m.collect_varieties({ category: m.nav_creatures(), count: tier.threshold });
  return acquisitionField(
    "season-milestones",
    <GameplayRelationItem
      layout="inline"
      name={`${season.name} · ${condition}`}
      media={season.image}
      quantity={quantity}
      destination={{ ...seasonLocation(season.id, "rewards"), hash: milestoneAnchor(tier.id) }}
    />,
  );
}

function KeepsakeSource({ group: { sources, row } }: { group: KeepsakeSourceGroup }) {
  const label = `${m.reward_tier({ rank: row.rank })} · ${row.requiresPass ? m.pass_keepsakes() : m.neighbor_keepsakes()}`;
  const shared = sources.length > 1;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      {sources.map(({ neighbor, row }) => (
        <GameplayRelationItem
          key={row.id}
          layout="inline"
          name={neighbor.name}
          note={shared ? undefined : label}
          quantity={!shared && row.reward.quantity !== 1 ? row.reward.quantity : undefined}
          media={neighbor.avatar}
          destination={keepsakeLocation(neighbor.id, row.id)}
        />
      ))}
      {shared && (
        <span className="inline-flex min-w-0 items-center gap-1.5 type-caption text-muted-foreground">
          <span>{label}</span>
          <RelationQuantity value={row.reward.quantity} />
        </span>
      )}
    </div>
  );
}

function seasonFields({ passes, returnsFrom, currencyFor }: RewardRelations, name: string) {
  const fields: DetailField[] = [];
  if (currencyFor?.length)
    fields.push({
      kind: "text",
      label: m.acquisition(),
      wide: true,
      value: m.season_currency_hint({
        currency: name,
        daily: m.daily_footprints(),
        shop: m.curio_emporium(),
        box: m.quirky_box(),
      }),
    });
  for (const { season, daily, quantity } of passes ?? []) {
    fields.push({
      kind: "content",
      label: daily ? m.travel_pass() : m.wonder_pass(),
      wide: true,
      value: (
        <GameplayRelationItem
          layout="inline"
          name={daily ? m.pass_daily() : m.pass_instant()}
          media={season.image}
          quantity={quantity}
          destination={{ ...seasonLocation(season.id, "keepsakes"), hash: "passes" }}
        />
      ),
    });
  }
  for (const { endReturn } of currencyFor ?? []) {
    if (!endReturn) continue;
    fields.push({
      kind: "content",
      label: m.season_end_return(),
      wide: true,
      value: (
        <GameplayRelationItem
          layout="inline"
          itemId={endReturn.id}
          rarity={endReturn.rarity}
          media={endReturn.image}
          name={m.season_return({ currency: name, footprints: endReturn.name })}
          destination={omnidexEntryLocation(endReturn)}
        />
      ),
    });
  }
  for (const { currency, season } of returnsFrom ?? []) {
    fields.push({
      kind: "content",
      label: m.acquisition(),
      wide: true,
      value: (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1">
          <EntryLink
            {...seasonLocation(season.id, "keepsakes")}
            hash="passes"
            className="inline-link"
          >
            {season.name}
          </EntryLink>
          <GameplayRelationItem
            layout="inline"
            itemId={currency.id}
            rarity={currency.rarity}
            media={currency.image}
            name={m.season_return({ currency: currency.name, footprints: name })}
            destination={omnidexEntryLocation(currency)}
          />
        </div>
      ),
    });
  }
  if (fields[0]) {
    fields[0].anchor = "season-currency";
    fields[0].highlightAnchor = true;
  }
  return fields;
}

function keepsakeFields(group: KeepsakeSourceGroup): DetailField[] {
  const { cost, repeatCost } = group.row;
  const fields: DetailField[] = [
    acquisitionField("keepsake-sources", <KeepsakeSource group={group} />),
    {
      kind: "content",
      label: repeatCost && cost.quantity ? m.first_redemption() : m.redeem_cost(),
      wide: !cost.quantity,
      value: cost.quantity ? <RewardLink {...cost} layout="inline" /> : m.pass_no_extra(),
    },
  ];
  if (repeatCost)
    fields.push({
      kind: "content",
      label: m.redeem_again(),
      value: <RewardLink {...repeatCost} layout="inline" />,
    });
  return fields;
}

function wonderFields(entries: RewardRelations["wonder"] = []) {
  const fields: DetailField[] = [];
  for (const { season, row } of entries) {
    fields.push(
      acquisitionField(
        fields.length === 0 ? "wonder-exchanges" : undefined,
        <GameplayRelationItem
          layout="inline"
          media={season.image}
          name={
            entries.length > 1 ? `${season.name} · ${m.wonder_keepsakes()}` : m.wonder_keepsakes()
          }
          note={m.wonder_condition({ pass: m.travel_pass() })}
          destination={{ ...seasonLocation(season.id, "keepsakes"), hash: wonderAnchor(row.id) }}
        />,
      ),
      {
        kind: "content",
        label: m.redeem_cost(),
        value: <RewardLink {...row.cost} layout="inline" />,
      },
    );
  }
  return fields;
}

function completionField(entries: RewardRelations["completion"]): DetailField | undefined {
  if (!entries?.length) return;
  return {
    kind: "content",
    label: m.completion_rewards(),
    anchor: "completion",
    highlightAnchor: true,
    wide: entries.length > 1,
    value: <Rewards entries={entries} hideSingleQuantity />,
  };
}

export function rewardPresentation(document: OmnidexDetailDocument) {
  const { entry, rewards = {} } = document;
  const { id, name, memberKind } = entry;
  const collections = collectionSources(rewards, id);
  const keepsakes = groupKeepsakeSources(rewards.keepsakes ?? []);
  const sources = acquisitionHints(document, collections.total);
  const hints = hintLabels(sources);
  const label = memberKind
    ? memberKind === "furniture"
      ? m.set_hint()
      : m.outfit_hint()
    : m.acquisition();
  const fields: DetailField[] = [];
  const exclusive = exclusiveSourceField(
    rewards.exclusive,
    { id, acquisitionHints: sources },
    label,
  );
  const collection = singleCollectionField(rewards, collections);
  if (exclusive) fields.push(exclusive);
  if (collection) fields.push(collection);
  if (keepsakes.length === 1) fields.push(...keepsakeFields(keepsakes[0]!));
  fields.push(...wonderFields(rewards.wonder), ...seasonFields(rewards, name));

  if (!exclusive && hints.length) {
    const first = fields[0];
    if (first?.kind === "content") {
      first.value = (
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 py-1">
          {first.value}
          {hints.map((hint) => (
            <span key={hint}>· {hint}</span>
          ))}
        </div>
      );
    } else fields.unshift({ kind: "textList", label, value: hints, separator: " ·" });
  }
  return {
    completion: completionField(rewards.completion),
    acquisitionFields: fields,
    sections: rewardSections(rewards, id, collections, keepsakes),
  };
}
