import type { Key, ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { formatProbability } from "@/features/localization/probability";
import { vignetteRequirementsAnchor } from "@/features/omnidex/entry-location";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { landingLevelName } from "./landing-level";
import styles from "./spawn-comparison.module.css";

export function SpawnDisclosure({ section, children }: { section: string; children: ReactNode }) {
  const label = m.starsea_spawn_shares();
  const [expanded, setExpanded] = useReadingState("expanded", false, section);
  return (
    <Accordion
      value={expanded ? [section] : []}
      onValueChange={(value) => setExpanded(value.length > 0)}
    >
      <AccordionItem value={section}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          <AccordionTrigger>
            <AccordionTitle>{label}</AccordionTitle>
          </AccordionTrigger>
          <ReferenceBadge subject={label} description={m.starsea_shares_hint()} />
        </div>
        <AccordionContent>
          <div className="grid min-w-0 gap-3">
            <p className="type-caption wrap-anywhere text-muted-foreground">
              {m.starsea_tier_hint()}
            </p>
            {children}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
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
