import type { HangoutRewards } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { RewardItems } from "../reward-items";
import { formatProbability } from "@/features/localization/probability";
import { cn } from "@/ui/lib/utils";
import { matchHeadings, treasureHeading } from "./labels";

function RewardHeading({
  heading,
  anchor,
  level: Heading = "h3",
}: {
  heading: { anchor: string; label: string };
  anchor?: string;
  level?: "h3" | "h4";
}) {
  return (
    <Heading
      id={heading.anchor}
      data-current={anchor === heading.anchor || undefined}
      className={cn(
        "w-fit data-current:journal-marker",
        Heading === "h3" ? "type-name" : "type-caption text-muted-foreground",
      )}
    >
      {heading.label}
    </Heading>
  );
}

export function HangoutRewardContent({
  data: { matches, treasure },
  itemId,
  anchor,
}: {
  data: HangoutRewards;
  itemId?: number;
  anchor?: string;
}) {
  const digging = treasureHeading();
  const matchItemId = anchor === digging.anchor && treasure?.id === itemId ? undefined : itemId;
  return (
    <div className="@container grid gap-4 wrap-anywhere hyphens-auto">
      {matches.map((match) => {
        const headings = matchHeadings(match.activities);
        return (
          <section
            key={headings.games.anchor}
            className="grid min-w-0 gap-2 not-first:border-t not-first:border-dashed not-first:pt-4"
          >
            <RewardHeading heading={headings.games} anchor={anchor} />
            <div className="grid gap-x-6 gap-y-2 @2xs:grid-cols-2">
              {(["win", "draw"] as const).map((outcome) => (
                <div
                  key={outcome}
                  className={cn("min-w-0", match[outcome].length > 1 && "col-span-full")}
                >
                  <RewardHeading heading={headings[outcome]} anchor={anchor} level="h4" />
                  <RewardItems
                    items={match[outcome]}
                    showProbability={match[outcome].length > 1}
                    itemId={matchItemId}
                  />
                </div>
              ))}
            </div>
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 type-caption text-muted-foreground">
                <RewardHeading heading={headings.lose} anchor={anchor} level="h4" />
                {match.uniformMaterialChance !== null && (
                  <p className="tabular-nums">
                    {m.hangout_equal_materials({
                      count: match.lose.length.toLocaleString(getLocale()),
                      chance: formatProbability(match.uniformMaterialChance),
                    })}
                  </p>
                )}
              </div>
              <RewardItems
                items={match.lose}
                showProbability={match.uniformMaterialChance === null && match.lose.length > 1}
                itemId={matchItemId}
              />
            </div>
          </section>
        );
      })}
      {treasure && (
        <section className="grid min-w-0 gap-1 not-first:border-t not-first:border-dashed not-first:pt-4">
          <RewardHeading heading={digging} anchor={anchor} />
          <RewardItems items={[treasure]} showProbability={false} itemId={itemId} />
        </section>
      )}
    </div>
  );
}
