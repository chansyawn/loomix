import type { Key, ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { formatProbability } from "@/features/localization/probability";
import { vignetteRequirementsAnchor } from "@/features/omnidex/entry-location";
import { ConfirmationBadge } from "@/features/wiki-pages/confirmation-badge";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { landingLevelName } from "./landing-level";
import styles from "./spawn-comparison.module.css";

export function SpawnDisclosure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Accordion>
      <AccordionItem>
        <AccordionTrigger>
          <AccordionTitle>{label}</AccordionTitle>
        </AccordionTrigger>
        <AccordionContent>
          <div className="grid min-w-0 gap-3">{children}</div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export function SpawnWeightHint() {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 type-caption wrap-anywhere text-muted-foreground">
      {m.starsea_tier_hint()}
      <ConfirmationBadge
        status="inferred"
        kind="rule"
        subject={m.starsea_spawn_shares()}
        description={m.starsea_shares_hint()}
      />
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
  const columns = [1, 2, 3].map((level, index) => ({
    label: landingLevelName(level),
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
