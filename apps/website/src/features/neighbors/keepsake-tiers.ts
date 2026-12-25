import type { KeepsakeRow } from "./reward-data";

export type KeepsakeTier = {
  rank: number;
  first: KeepsakeRow["cost"];
  standard?: KeepsakeRow;
  pass?: KeepsakeRow;
};

export function keepsakeTiers(entries: readonly KeepsakeRow[]) {
  const groups = new Map<number, KeepsakeRow[]>();
  for (const entry of entries) {
    const id = entry.cost.item.id;
    const rows = groups.get(id) ?? [];
    rows.push(entry);
    groups.set(id, rows);
  }
  return Array.from(groups.values(), (rows) => {
    const tiers = new Map<number, KeepsakeTier>();
    for (const row of rows) {
      const tier: KeepsakeTier = tiers.get(row.rank) ?? { rank: row.rank, first: row.cost };
      if (row.requiresPass) tier.pass = row;
      else {
        tier.standard = row;
        tier.first = row.cost;
      }
      tiers.set(row.rank, tier);
    }
    return {
      currency: rows[0]!.cost.item,
      hasPass: rows.some((row) => row.requiresPass),
      tiers: [...tiers.values()].sort((a, b) => a.rank - b.rank),
    };
  });
}
