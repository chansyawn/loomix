import { m } from "@/paraglide/messages.js";
import type { LocalizedString } from "@/paraglide/runtime.js";
import { cn } from "@/ui/lib/utils";
import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { RarityBar, rarityNames } from "@/features/omnidex/display/rarity";
import { ResourceImage } from "@/features/resources/resource-image";
import { Table, TableHeader } from "@/ui/components/table";
import { Toggle } from "@/ui/components/toggle";
import { FlowerRelation } from "./flower-relation";
import type { HairDyeingData, DyeRecipe } from "./model";
import {
  allowedFlowerTags,
  canPickRecipe,
  flowerPreview,
  flowersForRarity,
  recipePreview,
  shortColorName,
  type MatrixPick,
  type MatrixSelection,
} from "./query";

interface MatrixProps {
  data: HairDyeingData;
  selection: MatrixSelection;
  onPick: (pick: MatrixPick) => void;
}

const rowHeadingClass = "sticky inset-s-0 z-20 bg-background ps-1.5 text-start font-semibold";

function MatrixCheck() {
  return (
    <CheckIcon
      aria-hidden="true"
      strokeWidth={3}
      className="pointer-events-none absolute inset-e-0 bottom-0 z-10 size-3 rounded-full bg-primary p-px text-primary-foreground ring-1 ring-background"
    />
  );
}

export function DyeingMatrix({ data, selection, onPick }: MatrixProps) {
  const tags = allowedFlowerTags(data, selection);
  return (
    <div className="min-w-0 *:scroll-ps-20 @md/dyeing:*:overflow-visible">
      <Table aria-label={m.hair_recipe_overview()} className="min-w-md table-fixed text-center">
        <TableHeader className="sticky top-0 z-30">
          <tr className="text-xs *:h-8 *:font-semibold">
            <th scope="col" className={cn(rowHeadingClass, "w-20 bg-muted")}>
              {m.match_color()}
            </th>
            {data.colors.map((tag) => (
              <th
                key={tag}
                scope="col"
                title={data.colorLabels.get(tag)}
                className={tags?.has(tag) ? "underline underline-offset-4" : undefined}
              >
                <i
                  aria-hidden="true"
                  className="me-0.5 hidden size-2 rounded-full border bg-muted @lg/dyeing:inline-block"
                  style={{ backgroundColor: data.singleByColor.get(tag)?.group?.color }}
                />
                {shortColorName(data.colorLabels.get(tag)!)}
              </th>
            ))}
          </tr>
        </TableHeader>
        <RecipeRows data={data} selection={selection} onPick={onPick} />
        <FlowerRows data={data} selection={selection} onPick={onPick} tags={tags} />
      </Table>
    </div>
  );
}

function FilteredMark({ label }: { label: string }) {
  const description = m.dye_filtered({ label });
  return (
    <span
      className="grid min-h-8 place-items-center text-muted-foreground"
      role="img"
      aria-label={description}
      title={description}
    >
      —
    </span>
  );
}

function RecipeCell({
  data,
  recipe,
  selection,
  onPick,
}: MatrixProps & {
  recipe: DyeRecipe;
}) {
  const single = recipe.kind === "single";
  const input = single
    ? m.single_flower_color({ color: data.colorLabels.get(recipe.tag)! })
    : m.two_flower_colors({
        first: data.colorLabels.get(recipe.first)!,
        second: data.colorLabels.get(recipe.second)!,
      });
  const missing = Boolean(recipe.group && !recipe.count);
  const selected = selection.choice === recipe;
  const enabled = canPickRecipe(recipe, selection);
  const filtering =
    selection.targetId !== null || selection.rarity !== null || selection.flower !== null;
  const label = [input, recipe.group?.name ?? m.no_rule(), missing ? m.need_flowers() : null]
    .filter(Boolean)
    .join(" · ");
  if (filtering && !enabled && recipe.group && !missing) return <FilteredMark label={label} />;
  return (
    <Toggle
      size="icon"
      className="flex w-full"
      title={label}
      aria-label={enabled && filtering ? m.dye_included({ label }) : label}
      pressed={selected}
      disabled={!enabled}
      onPressedChange={() => onPick({ kind: "recipe", recipe })}
    >
      <span className="relative size-6 motion-safe:transition-transform motion-safe:group-active/toggle:scale-95">
        <SwatchFace
          shape="group"
          color={recipe.group?.color ?? "transparent"}
          className={cn(
            "block size-full overflow-visible",
            selected && "**:data-[slot=swatch-outline]:stroke-primary",
          )}
        />
        {missing && (
          <span
            aria-hidden="true"
            className="absolute inset-x-1 top-1/2 h-0.5 -rotate-45 bg-foreground ring-1 ring-background"
          />
        )}
        {selected && <MatrixCheck />}
      </span>
    </Toggle>
  );
}

function SectionRow({
  title,
  columns,
  label,
  summary,
  hint,
  children,
}: {
  title: LocalizedString;
  columns: number;
  label?: string;
  summary?: string | null;
  hint: LocalizedString;
  children?: ReactNode;
}) {
  return (
    <tr className="bg-muted">
      <th scope="rowgroup" className={cn(rowHeadingClass, "bg-muted text-sm")}>
        {title}
      </th>
      <td colSpan={columns}>
        <div
          className="flex min-h-9 flex-wrap items-center gap-x-2 gap-y-1 py-1 text-start"
          role="status"
        >
          {label ? (
            <>
              <span className="text-sm font-semibold wrap-anywhere">{label}</span>
              {summary && <span className="text-xs text-muted-foreground">{summary}</span>}
              {children}
            </>
          ) : (
            <span className="truncate text-muted-foreground">{hint}</span>
          )}
        </div>
      </td>
    </tr>
  );
}

function RecipeRows({ data, selection, onPick }: MatrixProps) {
  const preview = recipePreview(data, selection);
  return (
    <tbody id="dye-pairs" aria-label={m.recipe()} className="text-xs [&_td]:p-px">
      <SectionRow
        title={m.recipe()}
        columns={data.colors.length}
        label={preview?.label}
        summary={preview?.summary}
        hint={m.flower_pairing_explanation()}
      >
        {preview?.swatches?.length === 0 && (
          <span className="text-muted-foreground">{m.no_color_swatches()}</span>
        )}
        {preview?.swatches?.map((swatch, index) => (
          <span
            key={swatch.id}
            className="flex-none"
            role="img"
            aria-label={m.swatch_label({ index: index + 1, color: swatch.color })}
            title={swatch.color}
          >
            <SwatchFace shape="color" color={swatch.color} className="block size-6" />
          </span>
        ))}
        <span className="text-muted-foreground">{m.filtered_indicator()}</span>
      </SectionRow>
      {data.matrix.map((row, index) => (
        <tr key={data.colors[index]}>
          <th scope="row" className={rowHeadingClass}>
            {shortColorName(data.colorLabels.get(data.colors[index])!)}
          </th>
          {row.map((pair, column) => {
            const single = index === column ? data.singleByColor.get(pair.first) : null;
            return (
              <td key={data.colors[column]}>
                {single && (
                  <RecipeCell data={data} recipe={single} selection={selection} onPick={onPick} />
                )}
                {(!single || pair.group) && (
                  <RecipeCell data={data} recipe={pair} selection={selection} onPick={onPick} />
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </tbody>
  );
}

function FlowerRows({
  data,
  selection,
  onPick,
  tags,
}: MatrixProps & { tags: ReadonlySet<string> | null }) {
  const preview = flowerPreview(data, selection.flower, selection.rarity);
  const counts =
    selection.rarity === null ? data.counts : data.countsByRarity.get(selection.rarity);
  const hint =
    selection.choice && tags?.size
      ? m.dye_choices({
          colors: [...tags]
            .map((tag) => shortColorName(data.colorLabels.get(tag)!))
            .join(m.list_separator()),
        })
      : m.dye_select_cell();
  return (
    <>
      <tbody id="dye-flowers" aria-label={m.flower_material()} className="text-xs [&_td]:p-px">
        <SectionRow
          title={m.flower_material()}
          columns={data.colors.length}
          label={preview?.label}
          summary={preview?.summary}
          hint={tags?.size === 0 ? m.dye_no_materials() : hint}
        >
          {preview?.flowers.map((flower) => (
            <div key={flower.id} className="flex max-w-full shrink-0">
              <FlowerRelation flower={flower} />
            </div>
          ))}
        </SectionRow>
        {data.families.map((family) => (
          <tr key={family.id ?? "other"} className="h-8.5">
            <th scope="row" className={rowHeadingClass}>
              {family.name}
            </th>
            {data.colors.map((tag) => {
              const flowers = family.flowersByColor.get(tag);
              if (!flowers?.length)
                return (
                  <td key={tag} aria-label={m.no_flower()}>
                    ·
                  </td>
                );
              const cell = { kind: "cell", familyId: family.id, tag } as const;
              const matches = flowersForRarity(flowers, selection.rarity);
              const cellName = `${family.name} × ${data.colorLabels.get(tag)}`;
              if (!matches.length || (tags && !tags.has(tag)))
                return (
                  <td key={tag}>
                    <FilteredMark
                      label={matches.length ? cellName : m.dye_no_rarity({ name: cellName })}
                    />
                  </td>
                );
              const selected =
                selection.flower?.familyId === family.id && selection.flower.tag === tag;
              const flowerNames = matches.map((flower) =>
                m.with_detail({
                  label: flower.name,
                  detail:
                    flower.rarity === null ? m.missing_rarity() : rarityNames[flower.rarity](),
                }),
              );
              const label = m.dye_filter_recipes({
                name: cellName,
                flowers: flowerNames.join(m.list_separator()),
              });
              return (
                <td key={tag}>
                  <Toggle
                    size="icon"
                    className="relative flex h-auto min-h-8 w-full"
                    aria-label={label}
                    title={label}
                    pressed={selected}
                    onPressedChange={() => onPick(cell)}
                  >
                    <span className="flex flex-wrap items-center justify-center gap-0.5 py-0.5">
                      {matches.map((flower) => (
                        <span key={flower.id} className="relative isolate inline-flex">
                          <ResourceImage
                            image={flower.image}
                            alt=""
                            variant="thumbnail"
                            className="size-6 rounded-md"
                          />
                          <RarityBar rarity={flower.rarity} className="h-0.5" />
                        </span>
                      ))}
                    </span>
                    {selected && <MatrixCheck />}
                  </Toggle>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
      <tfoot className="bg-muted text-xs font-medium">
        <tr className="tabular-nums *:py-2">
          <th scope="row" className={cn(rowHeadingClass, "bg-muted")}>
            {m.flower_color_total()}
          </th>
          {data.colors.map((tag) => (
            <td key={tag}>{tags && !tags.has(tag) ? 0 : (counts?.get(tag) ?? 0)}</td>
          ))}
        </tr>
      </tfoot>
    </>
  );
}
