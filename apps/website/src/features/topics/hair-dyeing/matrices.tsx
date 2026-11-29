import { CheckIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { Table } from "@/ui/components/table";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import type { DyeingTopic, DyeRecipe } from "./model";
import {
  allowedFlowerTags,
  canPickRecipe,
  flowerPreview,
  isPickedRecipe,
  recipePreview,
  shortColorName,
  type MatrixPick,
  type MatrixSelection,
} from "./query";
import styles from "./topic.module.css";

interface MatrixProps {
  data: DyeingTopic;
  selection: MatrixSelection;
  onPick: (pick: MatrixPick) => void;
}

function ink(color?: string): CSSProperties {
  return { "--cell-paint": color ?? "var(--muted)" } as CSSProperties;
}

function MatrixHead({
  data,
  label,
  linkedTags,
}: {
  data: DyeingTopic;
  label: string;
  linkedTags?: ReadonlySet<string> | null;
}) {
  return (
    <thead>
      <tr>
        <th scope="col">{label}</th>
        {data.colors.map((tag) => (
          <th key={tag} scope="col" title={tag} data-linked={linkedTags?.has(tag) || undefined}>
            {label === "配色" && (
              <i
                className={styles["dye-dot"]}
                style={ink(data.singleByColor.get(tag)?.group?.color)}
              />
            )}
            {shortColorName(tag)}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function RecipeCell({
  recipe,
  rowTag,
  selection,
  onPick,
}: Pick<MatrixProps, "selection" | "onPick"> & {
  recipe: DyeRecipe;
  rowTag: string;
}) {
  const single = recipe.kind === "single";
  const input = single ? `单花 ${recipe.tag}` : `双花 ${recipe.first}＋${recipe.second}`;
  const missing = Boolean(recipe.group && !recipe.count);
  const selected = isPickedRecipe(selection.choice, recipe, rowTag);
  const enabled = canPickRecipe(recipe, selection);
  const filtering = selection.targetId !== null || selection.flower !== null;
  const label = `${input}，${recipe.group?.name ?? "无规则"}${missing ? "，缺花材" : ""}`;
  return (
    <button
      type="button"
      className={styles["dye-swatch"]}
      title={label}
      aria-label={enabled && filtering ? `${label}，符合当前筛选` : label}
      aria-pressed={selected}
      disabled={!enabled}
      data-missing={missing || undefined}
      onClick={() => onPick({ kind: "recipe", recipe, rowTag })}
    >
      <span className={styles["swatch-chip"]}>
        <SwatchFace
          shape="group"
          color={recipe.group?.color ?? "transparent"}
          className={styles["swatch-face"]}
        />
        {selected && (
          <CheckIcon aria-hidden="true" strokeWidth={3} className={styles["swatch-check"]} />
        )}
      </span>
    </button>
  );
}

export function TargetColors({ data, selection, onPick }: MatrixProps) {
  if (!data.targets.length) return null;
  const selected = selection.targetId?.toString() ?? "all";
  return (
    <div className={styles["target-colors"]}>
      <span>目标发色</span>
      <ToggleGroup
        aria-label="按目标发色反查"
        variant="outline"
        size="sm"
        spacing={1}
        className="min-w-0 flex-wrap"
        value={[selected]}
        onValueChange={([value = selected]) =>
          onPick({ kind: "target", groupId: value === "all" ? null : Number(value) })
        }
      >
        <ToggleGroupItem value="all">全部</ToggleGroupItem>
        {data.targets.map((group) => {
          const label = `反查${group.name}的配方`;
          return (
            <ToggleGroupItem
              key={group.id}
              value={String(group.id)}
              aria-label={label}
              title={label}
            >
              <SwatchFace shape="group" color={group.color} className="size-4" />
              {shortColorName(group.name)}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    </div>
  );
}

function PreviewRow({
  label,
  hint,
  children,
}: {
  label?: string;
  hint: string;
  children?: ReactNode;
}) {
  return (
    <div className={styles["shade-preview"]} role="status">
      {label ? (
        <>
          <span className="max-w-3/4 shrink-0 truncate font-semibold" title={label}>
            {label}
          </span>
          <div key={label} className={styles["shade-strip"]}>
            {children}
          </div>
        </>
      ) : (
        <span className="truncate text-muted-foreground">{hint}</span>
      )}
    </div>
  );
}

export function DyeingMatrix({ data, selection, onPick }: MatrixProps) {
  const preview = recipePreview(data, selection);
  return (
    <section className="min-w-0">
      <h2 className={styles["matrix-title"]}>查配方</h2>
      <PreviewRow label={preview?.label} hint="点配色格查看公式">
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
      </PreviewRow>
      <Table id="dye-pairs" aria-label="染发配色矩阵" className={styles["dye-grid"]}>
        <MatrixHead data={data} label="配色" />
        <tbody>
          {data.matrix.map((row, index) => (
            <tr key={data.colors[index]}>
              <th scope="row">{shortColorName(data.colors[index])}</th>
              {row.map((pair, column) => {
                const single = index === column ? data.singleByColor.get(pair.first) : null;
                return (
                  <td key={data.colors[column]}>
                    {single && (
                      <RecipeCell
                        recipe={single}
                        rowTag={data.colors[index]}
                        selection={selection}
                        onPick={onPick}
                      />
                    )}
                    {(!single || pair.group) && (
                      <RecipeCell
                        recipe={pair}
                        rowTag={data.colors[index]}
                        selection={selection}
                        onPick={onPick}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Table>
    </section>
  );
}

export function FlowerMatrix({ data, selection, onPick }: MatrixProps) {
  const tags = allowedFlowerTags(data, selection);
  const preview = flowerPreview(data, selection.flower);
  const hint =
    selection.choice && tags?.size
      ? `点数量查看${[...tags].map(shortColorName).join("、")}色花材`
      : "点数量查看具体花名";
  return (
    <section className="min-w-0">
      <h2 className={styles["matrix-title"]}>找花材</h2>
      <PreviewRow label={preview?.label} hint={tags?.size === 0 ? "当前配方缺少可用花材" : hint}>
        {preview?.flowers.join("、")}
      </PreviewRow>
      <Table
        id="dye-flowers"
        aria-label="花卉系列 × 染发匹配色"
        className={`${styles["dye-grid"]} ${styles["dye-families"]}`}
      >
        <MatrixHead data={data} label="系列" linkedTags={tags} />
        <tbody>
          {data.families.map((family) => (
            <tr key={family.id ?? "other"}>
              <th scope="row">{family.name}</th>
              {data.colors.map((tag) => {
                const count = family.flowersByColor.get(tag)?.length ?? 0;
                if (!count)
                  return (
                    <td key={tag} aria-label="无花材">
                      ·
                    </td>
                  );
                const cell = { kind: "cell", familyId: family.id, tag } as const;
                const linked = tags?.has(tag);
                return (
                  <td key={tag}>
                    <button
                      type="button"
                      className={styles["dye-cell"]}
                      aria-label={`${family.name} × ${tag}，${count} 种${linked ? "，符合当前筛选" : ""}`}
                      aria-pressed={
                        selection.flower?.familyId === family.id && selection.flower.tag === tag
                      }
                      disabled={linked === false}
                      data-hit={linked || undefined}
                      onClick={() => onPick(cell)}
                    >
                      {count}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">各色合计</th>
            {data.colors.map((tag) => (
              <td key={tag}>{data.counts.get(tag) ?? 0}</td>
            ))}
          </tr>
        </tfoot>
      </Table>
    </section>
  );
}
