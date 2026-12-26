import { m } from "@/paraglide/messages.js";
import { relationGrid } from "@/features/entry-relations/grid";
import { EntryLink } from "@/features/entry-relations/links";
import type { RewardRelations } from "@/features/entry-relations/reward-index";
import { RewardLink } from "@/features/entry-relations/reward-item";
import { seasonLocation } from "@/features/seasons/search";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { ItemDisplayCard } from "../display/item-display-card";
import { rewardItemLocation } from "../rewards/labels";
import { KeepsakeComparison, Payments } from "./keepsake-sections";
import type { CollectionSources, KeepsakeSourceGroup } from "./reward-model";

type WonderExchanges = NonNullable<RewardRelations["wonderPayments"]>;

function CollectionSummary({ itemId, sources }: { itemId: number; sources: CollectionSources }) {
  const rows = [
    {
      scope: "collections",
      anchor: "reward-collections",
      label: m.completion_rewards(),
      total: m.completion_reward_total,
      range: sources.completions,
    },
    {
      scope: "categories",
      anchor: "reward-categories",
      label: m.quantity_rewards(),
      total: m.quantity_reward_total,
      range: sources.quantities,
    },
  ] as const;
  return (
    <ul aria-label={m.reward_sources()} className="divide-y divide-dashed">
      {rows.map(({ scope, anchor, label, total, range }) => {
        if (!range) return null;
        const { count, min, max } = range;
        return (
          <li key={scope} id={anchor} data-anchor-highlight="">
            <EntryLink
              {...rewardItemLocation(scope, itemId)}
              id={scope === "categories" ? "season-milestones" : undefined}
              data-anchor-highlight=""
              className="group flex items-center justify-between gap-3 rounded-md py-2 type-body wrap-anywhere tabular-nums focus-visible:control-focus"
            >
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="type-name link-label link-underline">{label}</span>
                <span className="text-muted-foreground">{total({ count })}</span>
              </span>
              <span className="max-w-[45%] shrink-0 text-end">
                {m.reward_per_source({ amount: min === max ? String(min) : `${min}–${max}` })}
              </span>
            </EntryLink>
          </li>
        );
      })}
    </ul>
  );
}

function wonderSection(entries: WonderExchanges): DetailSection {
  const first = entries[0]!;
  const oneSeason = entries.every(({ season }) => season.id === first.season.id);
  const samePrice = entries.every(({ row }) => row.cost.quantity === first.row.cost.quantity);
  const { cost } = first.row;
  return {
    id: "wonder-exchanges",
    title: m.wonder_keepsakes(),
    link: oneSeason
      ? {
          label: first.season.name,
          destination: { ...seasonLocation(first.season.id, "keepsakes"), hash: "wonder" },
        }
      : undefined,
    content: (
      <div className="grid min-w-0 gap-3">
        <p className="type-body text-muted-foreground">
          {m.wonder_condition({ pass: m.travel_pass() })}
          {samePrice && (
            <span className="ms-1 inline-flex flex-wrap gap-x-1">
              {m.wonder_unit_cost()} {cost.item.name} ×{cost.quantity}
            </span>
          )}
        </p>
        <div className={relationGrid.members}>
          {entries.map(({ season, row }) => {
            const { item, quantity } = row.reward;
            const key = `${season.id}-${row.id}`;
            if (item.browsable === false) return <RewardLink key={key} {...row.reward} />;
            const subtitle = [
              !samePrice && `${m.redeem_cost()} ×${row.cost.quantity}`,
              quantity !== 1 && `×${quantity}`,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <ItemDisplayCard
                key={key}
                item={oneSeason ? { ...item, themeSeasons: undefined } : item}
                variant="member"
                subtitle={subtitle}
              />
            );
          })}
        </div>
      </div>
    ),
  };
}

export function rewardSections(
  { payments, wonderPayments }: RewardRelations,
  itemId: number,
  collections: CollectionSources,
  keepsakes: KeepsakeSourceGroup[],
): DetailSection[] {
  const sections: DetailSection[] = [];
  if (collections.total > 1)
    sections.push({
      id: "collection-sources",
      title: m.collection_sources(),
      content: <CollectionSummary itemId={itemId} sources={collections} />,
    });
  if (keepsakes.length > 1)
    sections.push({
      id: "keepsake-sources",
      title: m.neighbor_keepsakes(),
      content: <KeepsakeComparison groups={keepsakes} />,
    });
  if (payments?.length)
    sections.push({
      id: "keepsake-payments",
      title: m.neighbor_keepsakes(),
      content: <Payments entries={payments} itemId={itemId} />,
    });
  if (wonderPayments?.length) sections.push(wonderSection(wonderPayments));
  return sections;
}
