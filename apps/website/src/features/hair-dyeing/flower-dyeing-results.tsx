import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { SwatchFace } from "@/features/clothing/swatch-face";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import type { FlowerDyeingResult } from "./query";
import { CandidateShades, MaterialGroup, ResultCount } from "./recipe-materials";
import { MaterialPanel } from "./layout";

export function FlowerDyeingResults({
  heading: Heading,
  flowerName,
  results,
}: {
  heading: "h2" | "h3";
  flowerName: string;
  results: FlowerDyeingResult[];
}) {
  if (!results.length)
    return (
      <Empty>
        <EmptyDescription>{m.no_matching_dye()}</EmptyDescription>
      </Empty>
    );
  return (
    <section aria-label={m.available_hair_color()} className="@container/dyeing type-body">
      <Heading className={cn("mb-2", Heading === "h2" ? "type-section" : "type-name")}>
        {m.available_hair_color()} <ResultCount count={results.length} />
      </Heading>
      <Accordion>
        {results.map(({ group, single, partners }) => (
          <AccordionItem key={group.id} value={group.id}>
            <AccordionTrigger className="flex-wrap justify-between">
              <span className="flex items-center gap-2">
                <SwatchFace shape="group" color={group.color} scaleOutline className="size-6" />
                <AccordionTitle>{group.name}</AccordionTitle>
              </span>
              <span className="type-caption text-muted-foreground">
                {[
                  ...(single ? [m.single_dye()] : []),
                  ...partners.map(({ tag }) => m.dye_pair({ color: tag })),
                ].join(" / ")}
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <CandidateShades group={group} />
              {single && (
                <p className="mt-2">
                  {m.use_alone()}
                  {m.hair_color_use_flower({ name: flowerName })}
                </p>
              )}
              {partners.length > 0 && (
                <MaterialPanel label={m.flower_pairing()} embedded>
                  {partners.map(({ tag, flowers }) => (
                    <MaterialGroup
                      key={tag}
                      heading={Heading === "h2" ? "h4" : "h5"}
                      tag={tag}
                      flowers={flowers}
                    />
                  ))}
                </MaterialPanel>
              )}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
