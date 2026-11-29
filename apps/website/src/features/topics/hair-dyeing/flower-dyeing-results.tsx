import { SwatchFace } from "@/features/clothing/swatch-face";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import type { FlowerDyeingResult } from "./query";
import { CandidateShades, MaterialGroup, MaterialPanel } from "./recipe-materials";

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
        <EmptyDescription>当前条件下没有可染发色</EmptyDescription>
      </Empty>
    );
  return (
    <section aria-label="可染发色" className="@container/dyeing">
      <h3 className="mb-2 font-semibold">
        可染发色 <small className="font-normal text-muted-foreground">{results.length} 种</small>
      </h3>
      <Accordion>
        {results.map(({ group, single, partners }) => (
          <AccordionItem key={group.id} value={group.id}>
            <AccordionTrigger>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="flex items-center gap-2">
                  <SwatchFace shape="group" color={group.color} className="size-6" />
                  {group.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {[
                    ...(single ? ["单花可染"] : []),
                    ...partners.map(({ tag }) => `配${tag}花材`),
                  ].join(" / ")}
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <CandidateShades group={group} />
              {single && <p className="mt-2">单独使用{flowerName}即可染出此色系。</p>}
              {partners.length > 0 && (
                <MaterialPanel label="搭配花材">
                  {partners.map(({ tag, flowers }) => (
                    <MaterialGroup key={tag} tag={tag} flowers={flowers} />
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
