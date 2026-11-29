import { CheckIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { QualityBar } from "@/features/omnidex/quality";
import { Table } from "@/ui/components/table";
import { Toggle } from "@/ui/components/toggle";
import { FlowerRelation } from "./flower-relation";
import type { DyeingTopic, DyeRecipe } from "./model";
import {
  allowedFlowerTags,
  canPickRecipe,
  flowerPreview,
  flowersForQuality,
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
  const filtering =
    selection.targetId !== null || selection.quality !== null || selection.flower !== null;
  const label = `${input}，${recipe.group?.name ?? "无规则"}${missing ? "，缺花材" : ""}`;
  return (
    <Toggle
      className={styles["dye-swatch"]}
      title={label}
      aria-label={enabled && filtering ? `${label}，符合当前筛选` : label}
      pressed={selected}
      disabled={!enabled}
      data-missing={missing || undefined}
      onPressedChange={() => onPick({ kind: "recipe", recipe, rowTag })}
    >
      <span className={styles["swatch-chip"]}>
        <SwatchFace
          shape="group"
          color={recipe.group?.color ?? "transparent"}
          className={styles["swatch-face"]}
        />
        {selected && (
          <CheckIcon aria-hidden="true" strokeWidth={3} className={styles["matrix-check"]} />
        )}
      </span>
    </Toggle>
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
      <h2 className={styles["matrix-title"]}>配色矩阵</h2>
      <p className="text-xs text-muted-foreground">行列是花材的染发匹配色，格内是结果色系。</p>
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
  const preview = flowerPreview(data, selection.flower, selection.quality);
  const counts =
    selection.quality === null ? data.counts : data.countsByQuality.get(selection.quality);
  const hint =
    selection.choice && tags?.size
      ? `可选${[...tags].map(shortColorName).join("、")}色花材`
      : "点花材格查看花名并筛选配方";
  return (
    <section className="min-w-0">
      <h2 className={styles["matrix-title"]}>花材矩阵</h2>
      <p className="text-xs text-muted-foreground">按花卉系列和染发匹配色查看花材。</p>
      <PreviewRow label={preview?.label} hint={tags?.size === 0 ? "当前条件下没有可用花材" : hint}>
        {preview?.flowers.map((flower) => (
          <div key={flower.id} className="shrink-0">
            <FlowerRelation flower={flower} />
          </div>
        ))}
      </PreviewRow>
      <Table
        id="dye-flowers"
        aria-label="花卉系列 × 染发匹配色"
        className={`${styles["dye-grid"]} ${styles["dye-families"]}`}
        style={{ "--flower-columns": data.colors.length } as CSSProperties}
      >
        <MatrixHead data={data} label="系列" linkedTags={tags} />
        <tbody>
          {data.families.map((family) => (
            <tr key={family.id ?? "other"}>
              <th scope="row">{family.name}</th>
              {data.colors.map((tag) => {
                const flowers = family.flowersByColor.get(tag);
                if (!flowers?.length)
                  return (
                    <td key={tag} aria-label="无花材">
                      ·
                    </td>
                  );
                const cell = { kind: "cell", familyId: family.id, tag } as const;
                const linked = tags?.has(tag);
                const matches = flowersForQuality(flowers, selection.quality);
                const empty = matches.length === 0;
                if (empty)
                  return (
                    <td key={tag} aria-label="无符合品阶的花材">
                      ·
                    </td>
                  );
                const selected =
                  selection.flower?.familyId === family.id && selection.flower.tag === tag;
                const label = `${family.name} × ${tag}，${matches.map((flower) => flower.name).join("、")}，筛选配方`;
                return (
                  <td key={tag}>
                    <Toggle
                      className={styles["dye-cell"]}
                      data-hit={linked || undefined}
                      aria-label={label}
                      pressed={selected}
                      disabled={linked === false}
                      onPressedChange={() => onPick(cell)}
                    >
                      {matches.map((flower) => (
                        <span key={flower.id} className="relative isolate inline-flex">
                          <FlowerRelation
                            flower={flower}
                            variant="thumbnail"
                            linkToDetail={false}
                          />
                          <QualityBar quality={flower.quality} className="h-0.5" />
                        </span>
                      ))}
                      {selected && (
                        <CheckIcon
                          aria-hidden="true"
                          strokeWidth={3}
                          className={styles["matrix-check"]}
                        />
                      )}
                    </Toggle>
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
              <td key={tag}>{tags && !tags.has(tag) ? 0 : (counts?.get(tag) ?? 0)}</td>
            ))}
          </tr>
        </tfoot>
      </Table>
    </section>
  );
}
