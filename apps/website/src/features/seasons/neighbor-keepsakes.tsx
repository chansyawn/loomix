import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, ArrowLeftRightIcon, ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { cn } from "@/ui/lib/utils";
import { EntryLink } from "@/features/entry-relations/links";
import { RewardLink } from "@/features/entry-relations/reward-item";
import { Keepsakes, KeepsakeCost, KeepsakePassHint } from "@/features/neighbors/keepsakes";
import { ResourceImage } from "@/features/resources/resource-image";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import type { Season } from "./data";
import {
  keepsakeDifferences,
  type KeepsakeDifference,
  type KeepsakeOffer,
} from "./reward-comparison";
import styles from "./keepsakes.module.css";

type Neighbor = Season["neighbors"][number];

function NeighborLink({
  seasonId,
  person,
  selected,
}: {
  seasonId: number;
  person: Neighbor;
  selected?: boolean;
}) {
  return (
    <Link
      to="/seasons"
      search={{ season: seasonId, view: "keepsakes", neighbor: person.id }}
      hash="friend-switch"
      aria-current={selected ? "page" : undefined}
      className={cn(
        "group flex min-w-0 flex-wrap items-center justify-center gap-x-1.5 rounded-xl px-2 py-1 type-name text-balance link-label focus-visible:control-focus",
        selected !== undefined && "hover:bg-muted",
        selected && "bg-muted text-link",
      )}
    >
      <ResourceImage
        image={person.avatar}
        variant="sticker"
        alt=""
        className="size-8 shrink-0 artwork-lift @xl/page:size-9"
      />
      <span>{person.name}</span>
    </Link>
  );
}

function Prices({ first, repeat }: Pick<KeepsakeOffer, "first" | "repeat">) {
  return (
    <span className={styles.prices}>
      <span className="inline-flex items-center gap-1">
        <span className="sr-only">{m.first_cost()}</span>
        <KeepsakeCost {...first} />
      </span>
      {repeat && (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          {m.repeat_short()}
          <KeepsakeCost {...repeat} />
        </span>
      )}
    </span>
  );
}

function Differences({
  seasonId,
  neighbors,
  rows,
}: {
  seasonId: number;
  neighbors: Neighbor[];
  rows: KeepsakeDifference[];
}) {
  const count = new Set(rows.map((row) => row.rank)).size;
  const columns = { gridTemplateColumns: `repeat(${neighbors.length}, minmax(0, 1fr))` };
  return (
    <>
      <div className="mb-2 flex flex-wrap justify-between gap-x-3 gap-y-1 type-body text-muted-foreground">
        <p>{m.keepsake_differences({ count })}</p>
        {rows.some((row) => row.slot === "pass") && <KeepsakePassHint label={m.pass_guide()} />}
      </div>
      <Table
        aria-label={m.compare_keepsakes()}
        className={styles.comparison}
        containerProps={{ className: "overflow-x-visible" }}
      >
        <TableHeader>
          <TableRow style={columns}>
            <TableHead scope="col" className="w-1/5">
              {m.tier_label()} · {m.first_cost()}
            </TableHead>
            {neighbors.map((person) => (
              <TableHead scope="col" key={person.id}>
                <NeighborLink person={person} seasonId={seasonId} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ rank, slot, offers, commonPrice }) => (
            <TableRow key={`${rank}-${slot}`} style={columns}>
              <TableHead scope="row">
                <div className={styles.tier}>
                  <span>{m.reward_tier({ rank })}</span>
                  <span className="type-caption text-muted-foreground">
                    {slot === "pass" ? m.keepsake_pass_short() : m.keepsake_standard_short()}
                  </span>
                  {commonPrice && <Prices {...commonPrice} />}
                </div>
              </TableHead>
              {offers.map((entry, i) => (
                <TableCell key={neighbors[i]!.id}>
                  {entry ? (
                    <div className={styles.prize}>
                      <RewardLink
                        item={entry.reward.item}
                        quantity={entry.reward.quantity === 1 ? undefined : entry.reward.quantity}
                        layout="primary"
                      />
                      {!commonPrice && <Prices {...entry} />}
                      {!commonPrice && entry.included && (
                        <span className="type-caption text-muted-foreground">
                          {m.pass_no_extra()}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

export function NeighborKeepsakes({
  seasonId,
  neighbors,
  selected,
  compare,
  onCompare,
}: {
  seasonId: number;
  neighbors: Neighbor[];
  selected: Neighbor;
  compare: boolean;
  onCompare: () => void;
}) {
  const rows = keepsakeDifferences(neighbors);
  const comparing = compare && rows.length > 0;
  return (
    <DetailChapter
      id="friend-switch"
      title={m.neighbor_keepsakes()}
      actions={
        rows.length
          ? (scrollToHeading) => (
              <Button
                className={styles.toggle}
                aria-pressed={comparing}
                onClick={() => {
                  scrollToHeading();
                  onCompare();
                }}
              >
                {comparing ? <ArrowLeftIcon aria-hidden /> : <ArrowLeftRightIcon aria-hidden />}
                {comparing ? m.keepsakes_by_neighbor() : m.compare_keepsakes()}
              </Button>
            )
          : undefined
      }
    >
      {comparing ? (
        <Differences seasonId={seasonId} neighbors={neighbors} rows={rows} />
      ) : (
        <Keepsakes
          entries={selected.keepsakes}
          name={selected.name}
          toolbar={
            <>
              <nav aria-label={m.season_neighbors()} className={styles.neighbors}>
                {neighbors.map((person) => (
                  <NeighborLink
                    key={person.id}
                    seasonId={seasonId}
                    person={person}
                    selected={selected.id === person.id}
                  />
                ))}
              </nav>
              {selected.hasCompanionGifts && (
                <EntryLink
                  to="/neighbors/$id"
                  params={{ id: String(selected.id) }}
                  hash="companion-gifts"
                  className="chapter-link @xl/page:ms-auto"
                >
                  {m.companion_gifts()}
                  <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
                </EntryLink>
              )}
            </>
          }
        />
      )}
    </DetailChapter>
  );
}
