import { WonderTrade } from "@/features/seasons/wonder-trade";
import { m } from "@/paraglide/messages.js";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionTitle,
  AccordionContent,
} from "@/ui/components/accordion";
import { EntryLink } from "@/features/entry-relations/links";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { relationGrid } from "@/features/entry-relations/grid";
import type { RewardRelations } from "@/features/entry-relations/reward-index";
import { RewardLink, Rewards } from "@/features/entry-relations/reward-item";
import { exclusiveAnchor } from "@/features/neighbors/exclusive-link";
import { ExchangeCost, keepsakeLabel, keepsakeLocation } from "@/features/neighbors/keepsakes";
import { seasonLocation, milestoneAnchor, wonderAnchor } from "@/features/seasons/search";
import { shopLocation } from "@/features/shops/location";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { omnidexEntryLocation } from "../entry-location";
import { rewardCategoryLabels, rewardThreshold, rewardsLocation } from "../rewards/labels";

type Exchanges = NonNullable<RewardRelations["payments"]>;

function Payments({ entries }: { entries: Exchanges }) {
  const [selected, setSelected] = useReadingState("paymentNeighbors", []);
  const groups = new Map<number, Exchanges>();
  for (const entry of entries) {
    const rows = groups.get(entry.neighbor.id) ?? [];
    rows.push(entry);
    groups.set(entry.neighbor.id, rows);
  }
  return (
    <Accordion multiple value={selected} onValueChange={setSelected}>
      {Array.from(groups, ([id, rows]) => (
        <AccordionItem key={id} value={id}>
          <AccordionTrigger>
            <AccordionTitle>{rows[0]!.neighbor.name}</AccordionTitle>
          </AccordionTrigger>
          <AccordionContent>
            <ul className="divide-y divide-border">
              {rows.map(({ row }) => (
                <li
                  key={row.id}
                  className="grid min-w-0 items-center gap-x-3 gap-y-2 py-2 @xl/detail-content:grid-cols-[minmax(5rem,22%)_1fr_1fr]"
                >
                  <EntryLink
                    {...keepsakeLocation(id, row.id)}
                    className="inline-link type-name wrap-anywhere"
                  >
                    {keepsakeLabel(row)}
                  </EntryLink>
                  <RewardLink {...row.reward} layout="inline" />
                  <ExchangeCost row={row} />
                </li>
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

function neighborSections({ keepsakes, payments, exclusive }: RewardRelations): DetailSection[] {
  const sections: DetailSection[] = [];
  if (keepsakes?.length)
    sections.push({
      id: "keepsake-sources",
      title: m.neighbor_keepsakes(),
      content: (
        <div className="grid min-w-0 gap-3">
          {keepsakes.map(({ neighbor, row }) => (
            <div
              key={row.id}
              className="grid min-w-0 items-center gap-x-4 gap-y-2 @lg/detail-content:grid-cols-2"
            >
              <GameplayRelationItem
                name={neighbor.name}
                note={keepsakeLabel(row)}
                quantity={row.reward.quantity}
                media={neighbor.avatar}
                destination={keepsakeLocation(neighbor.id, row.id)}
              />
              <ExchangeCost row={row} />
            </div>
          ))}
        </div>
      ),
    });
  if (payments?.length)
    sections.push({
      id: "keepsake-payments",
      title: m.neighbor_keepsakes(),
      content: <Payments entries={payments} />,
    });
  if (exclusive?.length)
    sections.push({
      id: "exclusive-sources",
      title: m.related_neighbor(),
      content: (
        <div className={relationGrid.wide}>
          {exclusive.map(({ neighbor, kind, item }) => {
            const label = {
              furniture: m.companion_gifts(),
              set: m.companion_gifts(),
              recipe: item.card ? m.neighbor_event() : m.related_dishes(),
              clothing: m.bond_tasks(),
            }[kind];
            return (
              <GameplayRelationItem
                key={`${neighbor.id}-${item.id}`}
                name={neighbor.name}
                media={neighbor.avatar}
                note={`${label} · ${item.name}`}
                destination={{
                  to: "/neighbors/$id",
                  params: { id: String(neighbor.id) },
                  hash: exclusiveAnchor(item.id),
                }}
              />
            );
          })}
        </div>
      ),
    });
  return sections;
}

function seasonSections(
  { milestones, wonder, wonderPayments, passes, currencyFor, returnsFrom }: RewardRelations,
  itemId: number,
  itemName: string,
): DetailSection[] {
  const sections: DetailSection[] = [];
  if (currencyFor?.length || passes?.length || returnsFrom?.length)
    sections.push({
      id: "season-currency",
      title: m.reward_sources(),
      content: (
        <div className="grid min-w-0 gap-3 type-body">
          {currencyFor?.map(({ season, endReturn }) => (
            <div key={season.id} className="space-y-2">
              <EntryLink
                className="inline-link type-name"
                {...seasonLocation(season.id, "keepsakes")}
              >
                {season.name}
              </EntryLink>
              <p>
                {m.season_currency_hint({
                  currency: itemName,
                  daily: m.daily_footprints(),
                  shop: m.curio_emporium(),
                  box: m.quirky_box(),
                })}
              </p>
              {endReturn && (
                <div className="flex flex-wrap items-center gap-2">
                  <RewardLink
                    item={endReturn}
                    note={m.season_return({ currency: itemName, footprints: endReturn.name })}
                  />
                </div>
              )}
            </div>
          ))}
          {returnsFrom?.map(({ season, currency }) => (
            <div key={season.id} className="flex flex-wrap items-center gap-2">
              <EntryLink
                {...seasonLocation(season.id, "keepsakes")}
                hash="passes"
                className="inline-link type-name"
              >
                {season.name}
              </EntryLink>
              <RewardLink
                item={currency}
                note={m.season_return({ currency: currency.name, footprints: itemName })}
              />
            </div>
          ))}
          {passes?.map(({ season, daily, quantity }) => (
            <GameplayRelationItem
              key={`${season.id}-${daily}`}
              name={daily ? m.travel_pass() : m.wonder_pass()}
              note={daily ? m.pass_daily() : m.pass_instant()}
              quantity={quantity}
              media={season.image}
              destination={{ ...seasonLocation(season.id, "keepsakes"), hash: "passes" }}
            />
          ))}
        </div>
      ),
    });
  const exchanges = [...(wonder ?? []), ...(wonderPayments ?? [])];
  if (exchanges.length)
    sections.push({
      id: "wonder-exchanges",
      title: m.wonder_keepsakes(),
      content: (
        <div className="grid min-w-0 gap-3">
          <p className="type-body text-muted-foreground">
            {m.wonder_condition({ pass: m.travel_pass() })}
          </p>
          {exchanges.map(({ season, row }) => (
            <div
              key={`${season.id}-${row.id}`}
              className="flex flex-wrap items-center gap-x-4 gap-y-1"
            >
              <EntryLink
                {...seasonLocation(season.id, "keepsakes")}
                hash={wonderAnchor(row.id)}
                className="inline-link type-name"
              >
                {season.name} · {m.wonder_keepsakes()}
              </EntryLink>
              <WonderTrade row={row} current={itemId} />
            </div>
          ))}
        </div>
      ),
    });
  if (milestones?.length)
    sections.push({
      id: "season-milestones",
      title: m.omnidex_reward(),
      content: (
        <div className={relationGrid.wide}>
          {milestones.map(({ season, tier }) => (
            <GameplayRelationItem
              key={`${season.id}-${tier.id}`}
              name={season.name}
              note={`${m.nav_creatures()} · ${m.variety_count({ count: tier.threshold })}`}
              media={season.image}
              quantity={tier.rewards.find(({ item }) => item.id === itemId)?.quantity}
              destination={{
                ...seasonLocation(season.id, "rewards"),
                hash: milestoneAnchor(tier.id),
              }}
            />
          ))}
        </div>
      ),
    });
  return sections;
}

export function rewardSections(
  rewards: RewardRelations | undefined,
  { id: itemId, name }: { id: number; name: string },
): DetailSection[] {
  if (!rewards) return [];
  const sections: DetailSection[] = [];
  const { completion, collections, categories, offers } = rewards;
  if (completion?.length)
    sections.push({
      id: "completion",
      title: m.completion_rewards(),
      link: { label: m.collection_rewards(), destination: rewardsLocation("collections", itemId) },
      content: <Rewards entries={completion} />,
    });
  sections.push(...neighborSections(rewards), ...seasonSections(rewards, itemId, name));
  if (collections?.length)
    sections.push({
      id: "reward-collections",
      title: m.completion_rewards(),
      layout: "wideUses",
      relations: collections.map(({ item, quantity }) => ({
        key: item.id,
        name: item.name,
        content: (
          <GameplayRelationItem
            name={item.name}
            media={item.image ?? undefined}
            quantity={quantity}
            destination={{ ...omnidexEntryLocation(item), hash: "completion" }}
          />
        ),
      })),
    });
  if (categories?.length)
    sections.push({
      id: "reward-categories",
      title: m.category_rewards(),
      layout: "wideUses",
      relations: categories.map((tier) => {
        const name = rewardCategoryLabels[tier.category]();
        const threshold = rewardThreshold(tier.category, tier.threshold);
        return {
          key: tier.id,
          name,
          aliases: [threshold],
          content: (
            <GameplayRelationItem
              name={name}
              note={threshold}
              quantity={tier.rewards.find(({ item }) => item.id === itemId)?.quantity}
              destination={rewardsLocation("categories", tier.id)}
            />
          ),
        };
      }),
    });
  if (offers?.length)
    sections.push({
      id: "voucher-offers",
      title: offers[0]!.shop,
      count: offers.length,
      link: { label: m.nav_shops(), destination: shopLocation("giftarium") },
      content: (
        <div className={relationGrid.wide}>
          {offers.map(({ id, item, price }) => (
            <RewardLink key={id} item={item} note={price} />
          ))}
        </div>
      ),
    });
  return sections;
}
