import type { SpawnVariant } from "@loomix/schema/starsea";
import type { Key, ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { formatProbability } from "@/features/localization/probability";
import { vignetteRequirementsAnchor } from "@/features/omnidex/entry-location";
import { ConfirmationBadge } from "@/features/wiki-pages/confirmation-badge";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
import type { StarseaIslet } from "./view";
import { mineralTagId } from "./spawns";
import styles from "./spawn-comparison.module.css";

export function variantName(variant: SpawnVariant) {
  return variant === "regular" ? m.starsea_regular() : m.starsea_night();
}

type Summary = NonNullable<StarseaIslet["regions"][number]["resources"]>;

export function SpawnSummary({
  resources,
  showMinerals,
}: {
  resources: Summary;
  showMinerals?: boolean;
}) {
  const { categories, variant } = resources;
  const creatures = categories.filter(({ id }) => id !== mineralTagId);
  const minerals = showMinerals && creatures.length < categories.length;
  if (!creatures.length) return minerals ? m.starsea_deposits() : null;
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere">
      <span>
        {creatures.map(({ name }) => name).join(m.list_separator())}
        {" · "}
        {variant ? variantName(variant) : [m.starsea_regular(), m.starsea_night()].join(" / ")}
      </span>
      <ConfirmationBadge
        subject={m.starsea_creature_spawns()}
        status={variant ? "inferred" : "unresolved"}
        description={variant ? m.starsea_match_hint() : m.starsea_both_hint()}
      />
      {minerals && <span>· {m.starsea_deposits()}</span>}
    </span>
  );
}

export function SpawnWeightHint() {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 type-caption wrap-anywhere text-muted-foreground">
      {m.starsea_spawn_shares()}
      <ConfirmationBadge
        status="inferred"
        subject={m.starsea_spawn_shares()}
        description={m.starsea_shares_hint()}
      />
      <span>{m.starsea_tier_hint()}</span>
    </div>
  );
}

type SpawnRow = {
  shares: number[];
  vignette: { id: number; name: string } | null;
};

export function SpawnComparison<Row extends SpawnRow>({
  rows,
  label,
  getKey,
  renderName,
}: {
  rows: Row[];
  label: string;
  getKey: (row: Row) => Key;
  renderName: (row: Row) => ReactNode;
}) {
  const conditions = rows.some(({ vignette }) => vignette !== null);
  const columns = ["A", "B", "C"].map((tier, index) => ({
    label: m.starsea_tier({ tier }),
    width: conditions ? "14%" : "18%",
    render: (row: Row) => (
      <span className="tabular-nums">{formatProbability(row.shares[index]!)}</span>
    ),
  }));
  if (conditions)
    columns.push({
      label: m.starsea_vignette(),
      width: "24%",
      render: ({ vignette }) =>
        vignette ? (
          <EntryLink
            to="/vignettes/$id"
            params={{ id: String(vignette.id) }}
            hash={vignetteRequirementsAnchor}
            className="inline-link"
          >
            {vignette.name}
          </EntryLink>
        ) : (
          <span className="text-muted-foreground" data-empty-condition="">
            —
          </span>
        ),
    });
  return (
    <div className={styles.shares}>
      <DetailComparison
        label={label}
        rows={rows}
        getKey={getKey}
        identity={{ label, render: renderName }}
        columns={columns}
      />
    </div>
  );
}
