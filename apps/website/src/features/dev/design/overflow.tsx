import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { createNameMatcher, prepareNameSearch } from "@/features/name-search/matcher";
import { RelatedItemsCell } from "@/features/omnidex/related-items-cell";
import { itemLocation } from "@/features/omnidex/entry-location";
import { rarityNames } from "@/features/omnidex/display/rarity";
import type { PlantsTab } from "@/features/plants/data";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { InlineEntryList } from "@/features/wiki-pages/detail-page/entry-list";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { TextListCell } from "@/features/wiki-pages/list-page/table-columns";
import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { OverflowText } from "@/ui/components/overflow-text";
import { SearchInput } from "@/ui/components/search-input";
import { Section } from "./section";

async function loadExamples() {
  const [{ rows, products }] = await Promise.all([
    readWebsiteView<PlantsTab<"seeds">>("plants/seeds"),
    prepareNameSearch(),
  ]);
  let longest = rows[0];
  let seed = rows[0];
  for (const row of rows) {
    if (row.name.length > longest.name.length) longest = row;
    if (row.productIds.length > seed.productIds.length) seed = row;
  }
  const byId = new Map(products.map((item) => [item.id, item]));
  const harvests = rows
    .filter((row) => row.harvestCount !== null)
    .slice(0, 6)
    .map((row) => ({
      key: row.id,
      name: row.name,
      image: row.image,
      rarity: row.rarity,
      note: m.harvest_times({ count: row.harvestCount! }),
      destination: itemLocation(row),
    }));
  return {
    rows,
    longest,
    seed,
    items: seed?.productIds.map((id) => byId.get(id) ?? { id }) ?? [],
    harvests,
  };
}

function SeedCard({ rows }: { rows: PlantsTab<"seeds">["rows"] }) {
  const [query, setQuery] = useState("");
  const entries = rows.filter(createNameMatcher(query)).map((row) => ({
    key: row.id,
    name: row.name,
    image: row.image,
    rarity: row.rarity,
    destination: itemLocation(row),
  }));
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{m.seeds()}</CardTitle>
        <CardAction>
          <Badge>{m.list_total({ count: formatCount(entries.length) })}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid min-w-0 gap-3">
          <SearchInput
            ariaLabel={m.seed_search()}
            placeholder={m.list_search_placeholder()}
            value={query}
            onValueChange={setQuery}
          />
          {entries.length ? (
            <InlineEntryList label={m.seeds()} entries={entries} />
          ) : (
            <p className="type-body text-muted-foreground">{m.search_empty()}</p>
          )}
          <Link className="w-fit inline-link" to="/plants" search={{ view: "seeds", q: query }}>
            {m.nav_plants()}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export function OverflowExamples() {
  const data = useResource(loadExamples);
  const examples = data?.status === "ready" ? data.value : undefined;
  return (
    <Section title="OverflowText · OverflowList · Card">
      {examples && <SeedCard rows={examples.rows} />}
      <div className="flex flex-wrap items-start gap-6 text-sm">
        {examples?.longest && (
          <div className="grid w-36 min-w-0 gap-1">
            <div className="w-20 type-name">
              <OverflowText lines={1}>{examples.longest.name}</OverflowText>
            </div>
            {examples.longest.description && (
              <OverflowText>{examples.longest.description}</OverflowText>
            )}
          </div>
        )}
        {examples?.seed && (
          <div className="grid w-72 min-w-0 gap-1">
            <span className="type-name">{examples.seed.name}</span>
            <RelatedItemsCell label={m.related_plants()} items={examples.items} />
          </div>
        )}
        <div className="grid w-24 min-w-0 gap-1">
          <span className="type-name">{m.rarity()}</span>
          <TextListCell label={m.rarity()} values={rarityNames.map((name) => name())} />
        </div>
        {examples && examples.harvests.length > 0 && (
          <div className="grid w-72 min-w-0 gap-1">
            <span className="type-name">{m.label_harvest_count()}</span>
            <InlineEntryList label={m.label_harvest_count()} entries={examples.harvests} />
          </div>
        )}
        {data?.status === "error" && <Button onClick={data.retry}>{m.reload()}</Button>}
      </div>
    </Section>
  );
}
