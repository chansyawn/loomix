import { useState } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { createNameMatcher } from "@/infrastructure/name-search";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { SearchInput } from "@/ui/components/search-input";
import { QualityFilter } from "./filters";
import { FlowerRelation } from "./flower-relation";
import type { ColorPair, DyeFlower, DyeingTopic } from "./model";
import { flowerChoices, recipesForFlower } from "./query";
import { CandidateShades, MaterialGroup } from "./recipe-materials";
import styles from "./topic.module.css";

type FlowerSelection = { tag: string; flower: DyeFlower };

function partnerColor(recipe: ColorPair, tag: string) {
  return recipe.first === tag ? recipe.second : recipe.first;
}

function FlowerResults({
  data,
  selected,
  quality,
}: {
  data: DyeingTopic;
  selected: FlowerSelection;
  quality: number | null;
}) {
  const { tag, flower } = selected;
  const results = recipesForFlower(data, tag, flower, quality);
  if (!results.length)
    return (
      <Empty>
        <EmptyDescription>当前条件下没有可染发色</EmptyDescription>
      </Empty>
    );
  return (
    <section aria-label="可染发色">
      <h3 className="mb-2 font-semibold">
        可染发色 <small className="font-normal text-muted-foreground">{results.length} 种</small>
      </h3>
      <Accordion>
        {results.map(({ group, recipes }) => (
          <AccordionItem key={group.id} value={group.id}>
            <AccordionTrigger>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="flex items-center gap-2">
                  <SwatchFace shape="group" color={group.color} className="size-6" />
                  {group.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {recipes
                    .map((recipe) =>
                      recipe.kind === "single" ? "单花可染" : `配${partnerColor(recipe, tag)}花材`,
                    )
                    .join(" / ")}
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <CandidateShades group={group} />
              {recipes.some((recipe) => recipe.kind === "single") && (
                <p className="mt-2">单独使用{flower.name}即可染出此色系。</p>
              )}
              {recipes.some((recipe) => recipe.kind === "pair") && (
                <div className={styles["material-panel"]}>
                  <h4 className="font-semibold">
                    搭配花材 <small className="font-normal text-muted-foreground">任选一种</small>
                  </h4>
                  <div className={styles["material-groups"]}>
                    {recipes.flatMap((recipe) => {
                      if (recipe.kind === "single") return [];
                      const partner = partnerColor(recipe, tag);
                      return (
                        <MaterialGroup
                          key={partner}
                          tag={partner}
                          flowers={flowerChoices(data, partner, quality, flower.id)}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

export function FlowerLookup({ data }: { data: DyeingTopic }) {
  const [keyword, setKeyword] = useState("");
  const [quality, setQuality] = useState<number | null>(null);
  const [selected, setSelected] = useState<FlowerSelection | null>(null);
  const matches = createNameMatcher(keyword);
  const candidates = selected
    ? []
    : data.colors.flatMap((tag) =>
        flowerChoices(data, tag, quality)
          .filter((flower) => matches(flower.name))
          .map((flower) => ({ flower, tag })),
      );
  return (
    <>
      <div className={styles.filters}>
        <SearchInput
          ariaLabel="搜索花材"
          placeholder="搜索花名、拼音或首字母"
          className="max-w-md"
          value={keyword}
          onValueChange={(value) => {
            setKeyword(value);
            setSelected(null);
          }}
        />
        <QualityFilter
          data={data}
          value={quality}
          onChange={(value) => {
            setQuality(value);
            if (value !== null && selected?.flower.quality !== value) setSelected(null);
          }}
        />
      </div>
      {selected ? (
        <>
          <div className="my-4 flex flex-wrap items-center gap-3">
            <div aria-live="polite">
              <FlowerRelation flower={selected.flower} />
            </div>
            <span className="text-sm text-muted-foreground">染发匹配色 · {selected.tag}</span>
            <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
              更换花材
            </Button>
          </div>
          <FlowerResults
            key={selected.flower.id}
            data={data}
            selected={selected}
            quality={quality}
          />
        </>
      ) : candidates.length ? (
        <section aria-label="选择花材">
          <h2 className="mb-2 font-semibold">
            选择花材{" "}
            <small className="font-normal text-muted-foreground">{candidates.length} 种</small>
          </h2>
          <ul className={styles["flower-picker"]}>
            {candidates.map((candidate) => (
              <li
                key={candidate.flower.id}
                className="flex min-w-0 items-center justify-between gap-2"
              >
                <FlowerRelation flower={candidate.flower} />
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`查${candidate.flower.name}的染发配方`}
                  onClick={() => setSelected(candidate)}
                >
                  查配方
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <Empty>
          <EmptyDescription>没有匹配的花材，请更换花名或品阶。</EmptyDescription>
        </Empty>
      )}
    </>
  );
}
