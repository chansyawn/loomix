import { m } from "@/paraglide/messages.js";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionTitle,
  AccordionContent,
} from "@/ui/components/accordion";
import { Badge } from "@/ui/components/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { EntryLink } from "@/features/entry-relations/links";
import type { RewardRelations } from "@/features/entry-relations/reward-index";
import { ExchangeCost, Keepsakes, keepsakeLocation } from "@/features/neighbors/keepsakes";
import { ResourceImage } from "@/features/resources/resource-image";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import type { KeepsakeSourceGroup } from "./reward-model";

type Exchanges = NonNullable<RewardRelations["payments"]>;

export function Payments({ entries, itemId }: { entries: Exchanges; itemId: number }) {
  const [selected, setSelected] = useReadingState("paymentNeighbors", []);
  const groups = new Map<number, Exchanges>();
  for (const entry of entries) {
    const rows = groups.get(entry.neighbor.id) ?? [];
    rows.push(entry);
    groups.set(entry.neighbor.id, rows);
  }
  return (
    <Accordion multiple value={selected} onValueChange={setSelected}>
      {Array.from(groups, ([id, entries]) => {
        const { neighbor } = entries[0]!;
        const rows = entries.map(({ row }) => row);
        const count = new Set(rows.map(({ rank }) => rank)).size;
        return (
          <AccordionItem key={id} value={id}>
            <AccordionTrigger>
              <ResourceImage
                image={neighbor.avatar}
                alt=""
                variant="thumbnail"
                className="size-8 shrink-0"
              />
              <AccordionTitle>{neighbor.name}</AccordionTitle>
              <span className="ms-auto type-caption text-muted-foreground tabular-nums">
                {m.quantity_reward_total({ count })}
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <Keepsakes name={neighbor.name} entries={rows} payment={{ neighborId: id, itemId }} />
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}

function SourceNeighbors({ sources }: Pick<KeepsakeSourceGroup, "sources">) {
  return (
    <ul className="flex min-w-0 flex-wrap gap-1">
      {sources.map(({ neighbor, row }) => (
        <li key={row.id}>
          <Tooltip>
            <TooltipTrigger
              render={<EntryLink {...keepsakeLocation(neighbor.id, row.id)} />}
              aria-label={neighbor.name}
              className="group block"
            >
              <ResourceImage
                image={neighbor.avatar}
                alt=""
                variant="thumbnail"
                className="size-8 artwork-lift"
              />
            </TooltipTrigger>
            <TooltipContent>{neighbor.name}</TooltipContent>
          </Tooltip>
        </li>
      ))}
    </ul>
  );
}

export function KeepsakeComparison({ groups }: { groups: KeepsakeSourceGroup[] }) {
  return (
    <DetailComparison
      label={m.neighbor_keepsakes()}
      rows={groups}
      getKey={({ key }) => key}
      identity={{
        label: m.tier_label(),
        width: "20%",
        render: ({ row }) => (
          <span className="flex flex-wrap items-center gap-1.5">
            {m.reward_tier({ rank: row.rank })}
            {row.requiresPass && <Badge>{m.keepsake_pass_short()}</Badge>}
          </span>
        ),
      }}
      columns={[
        {
          label: m.nav_neighbors(),
          shortLabel: null,
          render: ({ sources }) => <SourceNeighbors sources={sources} />,
        },
        {
          label: m.redeem_cost(),
          width: "29%",
          render: ({ row }) => <ExchangeCost row={row} />,
        },
        {
          label: m.reward_label(),
          width: "14%",
          render: ({ row }) => <span className="tabular-nums">×{row.reward.quantity}</span>,
        },
      ]}
    />
  );
}
