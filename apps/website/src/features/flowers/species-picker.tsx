import { useLayoutEffect, useRef, useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import type { FlowerBreedingSeries } from "@/features/plants/model";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { ScrollableMenu } from "@/ui/components/scrollable-menu";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/ui/components/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { cn } from "@/ui/lib/utils";

interface SpeciesPickerProps {
  series: FlowerBreedingSeries[];
  selected: FlowerBreedingSeries;
  onChange: (id: number) => void;
}

function SpeciesGrid({ series, selected, onChange }: SpeciesPickerProps) {
  return (
    <div className="px-1">
      <ToggleGroup
        aria-label={m.flower_species()}
        value={[String(selected.id)]}
        onValueChange={([value]) => onChange(value ? Number(value) : selected.id)}
        className="grid w-full min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,4rem),1fr))] items-stretch @3xl/page:grid-cols-2"
      >
        {series.map(({ id, name, members }) => (
          <OverflowTooltip key={id}>
            <ToggleGroupItem
              value={String(id)}
              className="h-auto min-w-0 @max-3xl/page:items-start @3xl/page:min-h-11 @3xl/page:justify-start"
            >
              <span className="-mx-1 flex min-w-0 flex-col items-center gap-0.5 py-1 @3xl/page:mx-0 @3xl/page:flex-row @3xl/page:gap-1.5">
                <ResourceImage
                  image={members[0]?.image ?? null}
                  alt=""
                  variant="sticker"
                  className="size-7 shrink-0 @3xl/page:size-8"
                />
                <span className="max-w-full min-w-0 text-center type-caption text-balance @3xl/page:text-start @3xl/page:type-body">
                  <OverflowText>{name}</OverflowText>
                </span>
              </span>
            </ToggleGroupItem>
          </OverflowTooltip>
        ))}
      </ToggleGroup>
    </div>
  );
}

export function SpeciesPicker({ series, selected, onChange }: SpeciesPickerProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const sheetBody = useRef<HTMLDivElement>(null);
  const crowded = series.length > 16;
  const label = m.flower_species();
  function choose(id: number) {
    setOpen(false);
    if (id !== selected.id) onChange(id);
  }

  useLayoutEffect(() => {
    const button = trigger.current;
    if (!open || !button) return;
    const observer = new ResizeObserver(() => {
      if (!button.clientWidth) setOpen(false);
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [open]);

  return (
    <div className="min-w-0 @3xl/page:sticky @3xl/page:top-3">
      <div
        className={cn(
          "flex min-w-0 flex-col gap-3",
          crowded ? "@max-3xl/page:hidden" : "@max-3xl/page:[@media(height<36rem)]:hidden",
        )}
      >
        <h2 className="flex min-h-8 items-center type-title @max-3xl/page:sr-only">{label}</h2>
        <ScrollableMenu
          label={label}
          activeValue={selected.id}
          className="-mx-1 @3xl/page:max-h-[calc(100svh-12rem)]"
        >
          <SpeciesGrid series={series} selected={selected} onChange={choose} />
        </ScrollableMenu>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <div
          className={cn(
            "flex min-w-0 items-center justify-between gap-1 @3xl/page:hidden",
            !crowded && "[@media(height>=36rem)]:hidden",
          )}
        >
          <h2 className="max-w-1/2 shrink-0 type-title wrap-anywhere">{label}</h2>
          <SheetTrigger ref={trigger} render={<Button className="max-w-2/3 min-w-0 shrink" />}>
            <ResourceImage
              image={selected.members[0]?.image ?? null}
              variant="sticker"
              alt=""
              className="size-7 shrink-0"
            />
            <span className="truncate">{selected.name}</span>
            <ChevronDownIcon aria-hidden="true" />
          </SheetTrigger>
        </div>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh]"
          initialFocus={() => {
            const current =
              sheetBody.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
            current?.scrollIntoView({ block: "nearest" });
            return current ?? true;
          }}
        >
          <SheetHeader>
            <SheetTitle>{label}</SheetTitle>
          </SheetHeader>
          <SheetBody ref={sheetBody}>
            <SpeciesGrid series={series} selected={selected} onChange={choose} />
          </SheetBody>
        </SheetContent>
      </Sheet>
    </div>
  );
}
