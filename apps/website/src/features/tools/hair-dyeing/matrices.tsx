import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";
import { SwatchFace } from "@/features/omnidex/dress-up/swatch-face";
import { QualityBar, qualityNames } from "@/features/omnidex/quality";
import { ResourceImage } from "@/features/resources/resource-image";
import { Table } from "@/ui/components/table";
import { Toggle } from "@/ui/components/toggle";
import { FlowerRelation } from "@/features/tools/hair-dyeing/flower-relation";
import type { DyeingTool, DyeRecipe } from "@loomix/schema/website-views/tools/hair-dyeing/model";
import { dyeRecipeKey } from "@loomix/schema/website-views/tools/hair-dyeing/model";
import {
  allowedFlowerTags,
  canPickRecipe,
  flowerPreview,
  flowersForQuality,
  recipePreview,
  shortColorName,
  type MatrixPick,
  type MatrixSelection,
} from "@loomix/schema/website-views/tools/hair-dyeing/query";

interface MatrixProps {
  data: DyeingTool;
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
      <Table aria-label="染发配方与花材总览" className="min-w-md table-fixed text-center">
        <thead className="sticky top-0 z-30 bg-muted text-xs">
          <tr className="*:h-8 *:font-semibold">
            <th scope="col" className={cn(rowHeadingClass, "w-20 bg-muted")}>
              匹配色
            </th>
            {data.colors.map((tag) => (
              <th
                key={tag}
                scope="col"
                title={tag}
                className={tags?.has(tag) ? "underline underline-offset-4" : undefined}
              >
                <i
                  aria-hidden="true"
                  className="me-0.5 hidden size-2 rounded-full border bg-muted @lg/dyeing:inline-block"
                  style={{ backgroundColor: data.singleByColor.get(tag)?.group?.color }}
                />
                {shortColorName(tag)}
              </th>
            ))}
          </tr>
        </thead>
        <RecipeRows data={data} selection={selection} onPick={onPick} />
        <FlowerRows data={data} selection={selection} onPick={onPick} tags={tags} />
      </Table>
    </div>
  );
}

function FilteredMark({ label }: { label: string }) {
  const description = `${label}，已过滤`;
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
  recipe,
  selection,
  onPick,
}: Pick<MatrixProps, "selection" | "onPick"> & {
  recipe: DyeRecipe;
}) {
  const single = recipe.kind === "single";
  const input = single ? `单花 ${recipe.tag}` : `双花 ${recipe.first}＋${recipe.second}`;
  const missing = Boolean(recipe.group && !recipe.count);
  const selected =
    selection.choice !== null && dyeRecipeKey(selection.choice) === dyeRecipeKey(recipe);
  const enabled = canPickRecipe(recipe, selection);
  const filtering =
    selection.targetId !== null || selection.quality !== null || selection.flower !== null;
  const label = `${input}，${recipe.group?.name ?? "无规则"}${missing ? "，缺花材" : ""}`;
  if (filtering && !enabled && recipe.group && !missing) return <FilteredMark label={label} />;
  return (
    <Toggle
      size="icon"
      className="flex w-full"
      title={label}
      aria-label={enabled && filtering ? `${label}，符合当前筛选` : label}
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
  title: string;
  columns: number;
  label?: string;
  summary?: string | null;
  hint: string;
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
    <tbody id="dye-pairs" aria-label="配方" className="text-xs [&_td]:p-px">
      <SectionRow
        title="配方"
        columns={data.colors.length}
        label={preview?.label}
        summary={preview?.summary}
        hint="花色搭配不分先后，点色块查看配方"
      >
        {preview?.swatches?.length === 0 && <span className="text-muted-foreground">暂无色卡</span>}
        {preview?.swatches?.map((swatch, index) => (
          <span
            key={swatch.id}
            className="flex-none"
            role="img"
            aria-label={`色调 ${index + 1}，${swatch.color}`}
            title={swatch.color}
          >
            <SwatchFace shape="color" color={swatch.color} className="block size-6" />
          </span>
        ))}
        <span className="text-muted-foreground">— 表示已过滤</span>
      </SectionRow>
      {data.matrix.map((row, index) => (
        <tr key={data.colors[index]}>
          <th scope="row" className={rowHeadingClass}>
            {shortColorName(data.colors[index])}
          </th>
          {row.map((pair, column) => {
            const single = index === column ? data.singleByColor.get(pair.first) : null;
            return (
              <td key={data.colors[column]}>
                {single && <RecipeCell recipe={single} selection={selection} onPick={onPick} />}
                {(!single || pair.group) && (
                  <RecipeCell recipe={pair} selection={selection} onPick={onPick} />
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
  const preview = flowerPreview(data, selection.flower, selection.quality);
  const counts =
    selection.quality === null ? data.counts : data.countsByQuality.get(selection.quality);
  const hint =
    selection.choice && tags?.size
      ? `可选${[...tags].map(shortColorName).join("、")}色花材`
      : "点花材格查看花名并筛选配方";
  return (
    <>
      <tbody id="dye-flowers" aria-label="花材" className="text-xs [&_td]:p-px">
        <SectionRow
          title="花材"
          columns={data.colors.length}
          label={preview?.label}
          summary={preview?.summary}
          hint={tags?.size === 0 ? "当前条件下没有可用花材" : hint}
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
                  <td key={tag} aria-label="无花材">
                    ·
                  </td>
                );
              const cell = { kind: "cell", familyId: family.id, tag } as const;
              const matches = flowersForQuality(flowers, selection.quality);
              const cellName = `${family.name} × ${tag}`;
              if (!matches.length || (tags && !tags.has(tag)))
                return (
                  <td key={tag}>
                    <FilteredMark
                      label={matches.length ? cellName : `${cellName}，无符合品阶的花材`}
                    />
                  </td>
                );
              const selected =
                selection.flower?.familyId === family.id && selection.flower.tag === tag;
              const flowerNames = matches.map(
                (flower) =>
                  `${flower.name}（${flower.quality === null ? "品阶未提供" : qualityNames[flower.quality]}）`,
              );
              const label = `${cellName}，${flowerNames.join("、")}，筛选配方`;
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
                            name=""
                            variant="thumbnail"
                            className="size-6 rounded-md"
                          />
                          <QualityBar quality={flower.quality} className="h-0.5" />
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
            各色合计
          </th>
          {data.colors.map((tag) => (
            <td key={tag}>{tags && !tags.has(tag) ? 0 : (counts?.get(tag) ?? 0)}</td>
          ))}
        </tr>
      </tfoot>
    </>
  );
}
