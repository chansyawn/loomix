import { m } from "@/paraglide/messages.js";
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

export function FlowerDyeingResults({
  flowerName,
  results,
}: {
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
    <section aria-label={m.available_hair_color()} className="type-body">
      <h3 className="mb-2 type-name">
        {m.available_hair_color()} <ResultCount count={results.length} />
      </h3>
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
              <CandidateShades group={group} inline />
              {single && (
                <p className="mt-2">
                  {m.use_alone()}
                  {m.hair_color_use_flower({ name: flowerName })}
                </p>
              )}
              {partners.length > 0 && (
                <section
                  aria-label={m.flower_pairing()}
                  className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-4"
                >
                  {partners.map(({ tag, flowers }) => (
                    <MaterialGroup key={flowers[0].id} heading="h5" tag={tag} flowers={flowers} />
                  ))}
                </section>
              )}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
