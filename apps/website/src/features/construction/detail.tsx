import { useState } from "react";
import { useHydrated, useNavigate, useRouterState } from "@tanstack/react-router";
import { RotateCwIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { ResourceImage } from "@/features/resources/resource-image";
import { DetailPage } from "@/features/wiki-pages/detail-page/detail-page";
import { textField } from "@/features/wiki-pages/detail-page/field-model";
import type { Pattern, ConstructionView } from "./data";

type Decals = Pattern["decals"];
function DecalPreview({ selected }: { selected: Decals[number] }) {
  const [angle, rotate] = useState(0);
  return (
    <div
      id={`decal-${selected.id}`}
      className="top-(--detail-heading-height) z-1 bg-background py-2 [@media(min-height:32rem)]:sticky"
    >
      <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-card p-4">
        <div
          className="size-24 overflow-hidden rounded-2xl bg-muted @sm:size-32"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <ResourceImage image={selected.image} alt="" variant="thumbnail" eager />
        </div>
        <div className="grid min-w-0 flex-1 justify-items-start gap-3">
          <strong aria-live="polite" className="wrap-anywhere">
            {selected.name}
          </strong>
          <Button
            variant="secondary"
            disabled={!selected.image}
            onClick={() => rotate((previous) => (previous + 90) % 360)}
          >
            <RotateCwIcon />
            {m.construction_rotate()}
          </Button>
        </div>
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
    <div className="grid gap-2">
      <DecalPreview key={selected.id} selected={selected} />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
        {decals.map((decal) => (
          <button
            key={decal.id}
            type="button"
            aria-pressed={selected.id === decal.id}
            className="flex min-w-0 flex-col items-center gap-2 rounded-2xl p-2 text-xs font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent/25 aria-pressed:inset-ring-2 aria-pressed:inset-ring-accent"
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
    </div>
  );
}

export function constructionPresentation(
  record: Pick<Pattern, "name" | "image">,
  view: ConstructionView,
  decals: Decals,
) {
  return {
    classification: view === "roads" ? m.construction_roads() : m.decal_groups(),
    image: (
      <ResourceImage
        image={record.image}
        alt={record.name}
        eager
        className="aspect-auto size-full"
      />
    ),
    fields: [textField(m.scope_tools(), m.construction_roller())],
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
  const { image, classification, fields, sections } = constructionPresentation(
    pattern,
    pattern.view,
    pattern.decals,
  );
  return (
    <DetailPage
      image={
        pattern.view === "roads" ? (
          image
        ) : (
          <ResourceImage
            image={pattern.image}
            alt={pattern.name}
            variant="cover"
            eager
            className="aspect-auto size-full"
          />
        )
      }
      imageAspect={pattern.view === "roads" ? "aspect-square" : "aspect-2/1"}
      title={pattern.name}
      titleMetadata={<span className="text-sm text-muted-foreground">{classification}</span>}
      fieldGroups={[{ title: m.basic_info(), fields }]}
      sections={sections}
    />
  );
}
