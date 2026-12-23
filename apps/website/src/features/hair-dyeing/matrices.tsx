import { m } from "@/paraglide/messages.js";
import type { LocalizedString } from "@/paraglide/runtime.js";
import { cn } from "@/ui/lib/utils";
import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";
import { RarityBar, rarityNames } from "@/features/omnidex/display/rarity";
import { ResourceImage } from "@/features/resources/resource-image";
import { Table, TableHeader } from "@/ui/components/table";
import { TableToggle } from "@/ui/components/toggle";
import { FlowerRelation } from "./flower-relation";
import { ColorSpot } from "./color-spot";
import type { HairDyeingData, DyeRecipe } from "./model";
import {
  allowedFlowerTags,
  canPickRecipe,
  flowerPreview,
  flowersForRarity,
  recipeKey,
  recipePreview,
  shortColorName,
  type MatrixPick,
  type MatrixSelection,
} from "./query";

interface MatrixProps {
  data: HairDyeingData;
  selection: MatrixSelection;
  preview?: DyeRecipe;
  onPick: (pick: MatrixPick) => void;
}

const rowHeadingClass =
  "sticky inset-s-0 z-20 bg-background px-1.5 text-start font-semibold wrap-anywhere hyphens-auto";

function MatrixCheck() {
  return (
    <CheckIcon
      aria-hidden="true"
      strokeWidth={3}
      className="pointer-events-none absolute inset-e-0 bottom-0 z-10 size-3 rounded-full bg-primary p-px text-primary-foreground ring-1 ring-background"
    />
  );
}

export function DyeingMatrix({ data, selection, preview, onPick }: MatrixProps) {
  const tags = allowedFlowerTags(data, selection);
  const compact = data.colors.every(
    (tag) => shortColorName(data.colorLabels.get(tag)!).length <= 3,
  );
  return (
    <Table
      aria-label={m.hair_recipe_overview()}
      className={cn("table-fixed text-center", compact ? "min-w-md" : "min-w-lg")}
      containerProps={{
        className: cn(
          "@container/matrix min-h-32 flex-1 scroll-ps-(--heading) scroll-pt-10 overflow-auto rounded-xl",
          compact ? "[--heading:5rem]" : "[--heading:6rem]",
        ),
      }}
    >
      <TableHeader className="sticky top-0 z-30">
        <tr className="type-caption *:h-8 *:font-semibold">
          <th scope="col" className={cn(rowHeadingClass, "w-(--heading) bg-muted")}>
            <span className="block wrap-anywhere">{m.match_color()}</span>
          </th>
          {data.colors.map((tag) => (
            <th
              key={tag}
              scope="col"
              title={data.colorLabels.get(tag)}
              className="px-0.5 text-balance hyphens-auto"
            >
              <span className={cn("wrap-anywhere", tags?.has(tag) && "journal-marker")}>
                {shortColorName(data.colorLabels.get(tag)!)}
              </span>
            </th>
          ))}
        </tr>
      </TableHeader>
      <RecipeRows data={data} selection={selection} preview={preview} onPick={onPick} />
      <FlowerRows data={data} selection={selection} onPick={onPick} tags={tags} />
    </Table>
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
  preview,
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
  const highlighted = preview && recipeKey(preview) === recipeKey(recipe);
  const enabled = canPickRecipe(recipe, selection);
  const filtering =
    selection.targetId !== null || selection.rarity !== null || selection.flower !== null;
  const label = [input, recipe.group?.name ?? m.no_rule(), missing ? m.need_flowers() : null]
    .filter(Boolean)
    .join(" · ");
  if (filtering && !enabled && recipe.group && !missing) return <FilteredMark label={label} />;
  return (
    <TableToggle
      title={label}
      aria-label={enabled && filtering ? m.dye_included({ label }) : label}
      pressed={selected}
      disabled={!enabled}
      onPressedChange={() => onPick({ kind: "recipe", recipe })}
    >
      <span className="relative size-6 motion-safe:transition-transform motion-safe:group-active/toggle:scale-95">
        <ColorSpot
          color={recipe.group?.color ?? "transparent"}
          className={cn(
            "block size-full",
            highlighted && "outline-2 outline-offset-1 outline-foreground",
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
    </TableToggle>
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
      <th scope="rowgroup" className={cn(rowHeadingClass, "bg-muted type-name")}>
        {title}
      </th>
      <td colSpan={columns}>
        <div
          className="sticky inset-s-(--heading) flex min-h-9 max-w-[calc(100cqw-var(--heading))] flex-wrap items-center gap-x-2 gap-y-1 py-1 pe-1.5 text-start"
          role="status"
        >
          {label ? (
            <>
              <span className="type-name wrap-anywhere">{label}</span>
              {summary && <span className="type-caption text-muted-foreground">{summary}</span>}
              {children}
            </>
          ) : (
            <span className="wrap-anywhere text-muted-foreground">{hint}</span>
          )}
        </div>
      </td>
    </tr>
  );
}

function RecipeRows({ data, selection, preview: active, onPick }: MatrixProps) {
  const preview = recipePreview(data, selection);
  return (
    <tbody id="dye-pairs" aria-label={m.recipe()} className="type-caption [&_td]:p-px">
      <SectionRow
        title={m.recipe()}
        columns={data.colors.length}
        label={preview?.label}
        summary={preview?.summary}
        hint={m.flower_pairing_explanation()}
      >
        <span className="text-muted-foreground">{m.filtered_indicator()}</span>
      </SectionRow>
      {data.matrix.map((row, index) => (
        <tr key={data.colors[index]}>
          <th scope="row" className={rowHeadingClass}>
            {shortColorName(data.colorLabels.get(data.colors[index])!)}
          </th>
          {data.colors.map((tag, column) => {
            const pair = row[column] ?? data.matrix[column][index];
            const single = index === column ? data.singleByColor.get(pair.first) : null;
            return (
              <td key={tag}>
                {single && (
                  <RecipeCell
                    data={data}
                    recipe={single}
                    selection={selection}
                    preview={active}
                    onPick={onPick}
                  />
                )}
                {(!single || pair.group) && (
                  <RecipeCell
                    data={data}
                    recipe={pair}
                    selection={selection}
                    preview={active}
                    onPick={onPick}
                  />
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
      <tbody id="dye-flowers" aria-label={m.flower_material()} className="type-caption [&_td]:p-px">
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
                  <TableToggle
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
                  </TableToggle>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
      <tfoot className="bg-muted type-caption">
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
