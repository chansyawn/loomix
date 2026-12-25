import { useState } from "react";
import { useHydrated, useNavigate, useRouterState } from "@tanstack/react-router";
import { RotateCwIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { ResourceImage } from "@/features/resources/resource-image";
import { DetailBlock } from "@/features/wiki-pages/detail-page/detail-block";
import { DetailSticker } from "@/features/wiki-pages/detail-page/artwork";
import { DetailPage } from "@/features/wiki-pages/detail-page/detail-page";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import type { Pattern, ConstructionView, LucaFruit } from "./data";

type Decals = Pattern["decals"];
function DecalPreview({ selected }: { selected: Decals[number] }) {
  const [angle, rotate] = useState(0);
  return (
    <div className="flex w-full items-center gap-4 card-panel @xl/detail-content:flex-col @xl/detail-content:gap-3">
      <div
        className="size-24 overflow-hidden rounded-2xl bg-muted @xl/detail-content:size-36"
        style={{ transform: `rotate(${angle}deg)` }}
      >
        <ResourceImage image={selected.image} alt="" variant="thumbnail" eager />
      </div>
      <div className="grid min-w-0 flex-1 justify-items-start gap-2 @xl/detail-content:justify-items-center @xl/detail-content:text-center">
        <strong aria-live="polite" className="type-name wrap-anywhere">
          {selected.name}
        </strong>
        <Button
          disabled={!selected.image}
          onClick={() => rotate((previous) => (previous + 90) % 360)}
        >
          <RotateCwIcon data-icon="inline-start" />
          {m.construction_rotate()}
        </Button>
      </div>
    </div>
  );
}

function DecalSection({ decals }: { decals: Decals }) {
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const hash = useRouterState({ select: (state) => state.location.hash });
  const selected = decals.find((decal) => hydrated && `decal-${decal.id}` === hash) ?? decals[0]!;
  return (
    <DetailBlock
      aside
      toolbarId={`decal-${selected.id}`}
      actions={() => <DecalPreview key={selected.id} selected={selected} />}
    >
      <div className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
        {decals.map((decal) => (
          <button
            key={decal.id}
            type="button"
            aria-pressed={selected.id === decal.id}
            className="control-row flex min-w-0 flex-col items-center gap-2 rounded-2xl p-2 type-caption motion-safe:transition-colors"
            onClick={() =>
              void navigate({
                to: ".",
                hash: `decal-${decal.id}`,
                replace: true,
                search: true,
                state: true,
                resetScroll: false,
              })
            }
          >
            <ResourceImage
              image={decal.image}
              alt=""
              variant="thumbnail"
              className="w-full max-w-20 rounded-xl bg-card"
            />
            <span className="max-w-full text-balance wrap-anywhere">{decal.name}</span>
          </button>
        ))}
      </div>
    </DetailBlock>
  );
}

export function PatternImage({
  record,
  view,
  rarity,
}: {
  record: Pick<Pattern, "name" | "image">;
  view: ConstructionView;
  rarity?: number | null;
}) {
  if (view === "decalGroups")
    return (
      <ResourceImage
        image={record.image}
        alt={record.name}
        variant="thumbnail"
        eager
        className="absolute aspect-auto size-full"
      />
    );
  return (
    <DetailSticker
      image={record.image}
      alt={record.name}
      compact
      backdrop={<span className="item-display-base" data-rarity={rarity} />}
    />
  );
}

export function fruitPresentation(fruit: LucaFruit): OmnidexDetailPresentation {
  return {
    classification: m.luca_fruits(),
    fields: [{ kind: "text", label: m.fruit_position(), value: fruit.positionName }],
    sections: [
      {
        id: "effect-preview",
        title: m.effect_preview(),
        content: (
          <ResourceImage
            image={fruit.preview}
            alt={fruit.name}
            variant="illustration"
            className="mx-auto w-full max-w-2xl rounded-xl [&_img]:max-h-96"
          />
        ),
      },
    ],
  };
}

export function constructionPresentation(view: Pattern["view"], decals: Decals) {
  return {
    classification: view === "roads" ? m.construction_roads() : m.decal_groups(),
    sections: decals.length
      ? [
          {
            id: "decals",
            title: m.construction_decals(),
            count: decals.length,
            content: <DecalSection decals={decals} />,
          },
        ]
      : [],
  };
}

export function PatternDetail({ pattern }: { pattern: Pattern }) {
  const { classification, sections } = constructionPresentation(pattern.view, pattern.decals);
  return (
    <DetailPage
      image={<PatternImage record={pattern} view={pattern.view} />}
      imageAspect={pattern.view === "roads" ? "aspect-square" : "aspect-2/1"}
      title={pattern.name}
      titleMetadata={<span className="type-body text-muted-foreground">{classification}</span>}
      fieldGroups={[]}
      sections={sections}
    />
  );
}
