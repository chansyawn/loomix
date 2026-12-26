import { dyeFlowerQuantity } from "@loomix/schema/hair-dyeing";
import { m } from "@/paraglide/messages.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { CandidateList } from "@/features/wiki-pages/detail-page/candidate-list";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/ui/components/accordion";
import type { DyeFlower } from "./model";
import { PairingHeader, PairingRow } from "./pairing-row";
import { ResultCount } from "./palette";
import type { FlowerDyeingResult } from "./query";
import { FlowerQuantity } from "./recipe-materials";

export function FlowerDyeingResults({
  flower,
  tag,
  results,
}: {
  flower: Pick<DyeFlower, "name" | "rarity">;
  tag: string;
  results: FlowerDyeingResult[];
}) {
  const [open, setOpen] = useReadingState("dyeGroups", []);
  return (
    <section aria-label={m.available_hair_color()} className="type-body">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="inline-flex flex-wrap items-baseline gap-x-1.5 type-name">
          {flower.name} <FlowerQuantity flower={flower} />
          <span className="type-caption text-muted-foreground">
            {m.match_color()} · {tag}
          </span>
        </h3>
        <span className="type-caption text-muted-foreground">{m.dye_random_shade()}</span>
      </div>
      <PairingHeader detail />
      <Accordion value={open} onValueChange={setOpen}>
        {results.map((result) => (
          <AccordionItem key={result.group.id} value={result.group.id}>
            <AccordionTrigger>
              <PairingRow result={result} />
            </AccordionTrigger>
            <AccordionContent>
              {result.single && <p>{m.hair_color_use_flower({ name: flower.name })}</p>}
              {result.partners.length > 0 && (
                <section
                  aria-label={m.flower_pairing()}
                  className="@container grid gap-4 not-first:mt-3"
                >
                  {result.partners.map(({ tag: partner, flowers }) => (
                    <section key={flowers[0].id}>
                      <h4 className="mb-1 flex flex-wrap items-baseline gap-2 type-name">
                        {partner} <ResultCount count={flowers.length} />
                      </h4>
                      <CandidateList
                        anchor={`dye-${result.group.id}-${flowers[0].id}`}
                        label={partner}
                        empty={m.no_matching_flowers()}
                        items={flowers}
                        searching={false}
                        renderItem={(item) => (
                          <GameplayRelationItem
                            itemId={item.id}
                            name={item.name}
                            media={item.image}
                            rarity={item.rarity}
                            quantity={dyeFlowerQuantity(item.rarity)}
                            destination={relatedItemLocation(item)}
                          />
                        )}
                      />
                    </section>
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
