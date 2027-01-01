import { useState } from "react";
import { CheckIcon, ChevronRightIcon, PlusIcon, XIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { ToolWorkspace } from "@/features/wiki-pages/tool-workspace";
import { Button } from "@/ui/components/button";
import { OverflowTooltip } from "@/ui/components/overflow-text";
import { FlowerPicker } from "./flower-picker";
import type { DyeGroup, HairDyeingData, MatchedFlower } from "./model";
import { PairingHeader, PairingRow } from "./pairing-row";
import { MatchColor } from "./palette";
import { flowerDyeingResults } from "./query";
import { DyeFormula, FlowerSample, revealSelection } from "./recipe-materials";
import { chooseFlower, recipeForFlowers, type DyeSelection, type FlowerSlot } from "./selection";

function FlowerPosition({
  data,
  flower,
  label,
  active,
  onPick,
  onRemove,
}: {
  data: HairDyeingData;
  flower?: MatchedFlower;
  label: string;
  active?: boolean;
  onPick: () => void;
  onRemove?: () => void;
}) {
  return (
    <div className="relative flex min-w-0 flex-1 self-stretch">
      <OverflowTooltip>
        <button
          type="button"
          aria-pressed={active}
          aria-haspopup={active === undefined ? "dialog" : undefined}
          onClick={onPick}
          className="group control-row flex w-full min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 focus-visible:control-focus-inset"
        >
          <span className="sr-only">{label}</span>
          {flower ? (
            <>
              <FlowerSample flower={flower} />
              <span className="flex max-w-full flex-wrap items-center justify-center gap-x-1 type-caption text-muted-foreground">
                <span className="@max-sm/formula:sr-only">{m.match_color()}</span>
                <MatchColor data={data} tag={flower.tag} />
              </span>
            </>
          ) : (
            <>
              <span className="grid size-14 place-items-center rounded-xl border border-dashed border-muted-foreground text-muted-foreground @sm/formula:size-18">
                <PlusIcon className="size-5" />
              </span>
              <span className="type-name wrap-anywhere">{m.dye_add_flower()}</span>
            </>
          )}
        </button>
      </OverflowTooltip>
      {onRemove && (
        <Button
          size="sm"
          iconOnly
          aria-label={m.dye_remove_second()}
          onClick={onRemove}
          className="absolute inset-e-0 top-0"
        >
          <XIcon />
        </Button>
      )}
    </div>
  );
}

export function FlowerLookup({
  data,
  selection,
  onChange,
}: {
  data: HairDyeingData;
  selection: DyeSelection;
  onChange: (value: DyeSelection) => void;
}) {
  const [picker, setPicker] = useState<{ slot: FlowerSlot; target?: DyeGroup; keyword?: string }>({
    slot: "first",
  });
  const { slot, target } = picker;
  const { first, second, recipe } = selection;
  const results = flowerDyeingResults(data, first);
  const canUseAlone = !!recipeForFlowers(data, first);

  function removeSecond() {
    onChange(chooseFlower(data, selection, "second", undefined));
    setPicker({ slot: "second" });
  }

  return (
    <ToolWorkspace
      title={slot === "first" ? m.dye_choose_first() : m.dye_choose_second()}
      result={(close) => (
        <FlowerPicker
          key={slot + (target?.id ?? "")}
          data={data}
          selection={selection}
          slot={slot}
          target={target}
          keyword={picker.keyword ?? ""}
          onKeywordChange={(keyword) => setPicker({ ...picker, keyword })}
          onReset={() => setPicker({ slot })}
          onChoose={(flower) => {
            onChange(chooseFlower(data, selection, slot, flower));
            close();
          }}
        />
      )}
    >
      {(showPicker, compact) => {
        function pick(position: FlowerSlot, group?: DyeGroup) {
          if (slot !== position || target?.id !== group?.id)
            setPicker({ slot: position, target: group });
          showPicker();
        }
        return (
          <>
            <h2 className="type-title">{m.dye_current_flowers()}</h2>
            <DyeFormula
              group={recipe.group}
              showPlus={!!second}
              first={
                <FlowerPosition
                  data={data}
                  flower={first}
                  label={m.dye_choose_first()}
                  active={compact ? undefined : slot === "first"}
                  onPick={() => pick("first")}
                />
              }
              second={
                <FlowerPosition
                  data={data}
                  flower={second}
                  label={m.dye_choose_second()}
                  active={compact ? undefined : slot === "second"}
                  onPick={() => pick("second")}
                  onRemove={second && canUseAlone ? removeSecond : undefined}
                />
              }
            />
            <section className="flex min-h-40 flex-none flex-col gap-2 border-t border-dashed pt-3 [@media(min-height:32rem)]:flex-1">
              <h3 className="flex flex-wrap items-baseline justify-between gap-x-2 type-title wrap-anywhere">
                {m.dye_flower_recipes({ name: first.name })}
                <span className="type-caption text-muted-foreground tabular-nums">
                  {m.dye_group_count({ count: results.length })}
                </span>
              </h3>
              <PairingHeader />
              <div
                ref={revealSelection}
                key={first.id}
                className="relative flex min-h-0 flex-col gap-1 overflow-y-auto"
              >
                {results.map((result) => {
                  const selected = recipe.group.id === result.group.id;
                  const Icon = selected ? CheckIcon : ChevronRightIcon;
                  return (
                    <button
                      key={result.group.id}
                      type="button"
                      aria-pressed={selected}
                      aria-haspopup={compact && result.partners.length ? "dialog" : undefined}
                      onClick={() =>
                        result.partners.length ? pick("second", result.group) : removeSecond()
                      }
                      className="control-feedback relative flex min-h-12 shrink-0 items-center gap-2 rounded-xl px-2 py-1 text-start focus-visible:control-focus-inset"
                    >
                      <PairingRow result={result} data={data} />
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        );
      }}
    </ToolWorkspace>
  );
}
