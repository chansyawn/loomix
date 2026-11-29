import { CheckIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { Table } from "@/ui/components/table";
import type { DyeingTopic, DyeRecipe } from "./model";
import { isRelatedRecipe, sameSelection, usesColor, type MatrixSelection } from "./query";
import styles from "./topic.module.css";

interface MatrixProps {
  data: DyeingTopic;
  selection: MatrixSelection | null;
  onPick: (selection: MatrixSelection) => void;
}

const short = (tag: string) => tag.replace(/色系?$|系$/u, "") || tag;
function ink(color?: string): CSSProperties {
  return { "--cell-paint": color ?? "var(--muted)" } as CSSProperties;
}

function MatrixHead({ data, label }: { data: DyeingTopic; label: string }) {
  return (
    <thead>
      <tr>
        <th scope="col">{label}</th>
        {data.colors.map((tag) => (
          <th key={tag} scope="col" title={tag}>
            <i
              className={styles["dye-dot"]}
              style={ink(data.singleByColor.get(tag)?.group?.color)}
            />
            {short(tag)}
          </th>
        ))}
      </tr>
    </thead>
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
  const selected = sameSelection(selection, recipe);
  const related = isRelatedRecipe(recipe, selection);
  const label = `${input}，${recipe.group?.name ?? "无规则"}${missing ? "，缺花材" : ""}`;
  return (
    <button
      type="button"
      className={styles["dye-swatch"]}
      title={label}
      aria-label={label}
      aria-pressed={selected}
      disabled={!recipe.group}
      data-dim={(selection?.kind === "cell" && !related) || undefined}
      data-hit={related || undefined}
      data-missing={missing || undefined}
      onClick={() => onPick(recipe)}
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

export function DyeingMatrix({ data, selection, onPick }: MatrixProps) {
  return (
    <Table id="dye-pairs" className={styles["dye-grid"]}>
      <caption>染发配色矩阵</caption>
      <MatrixHead data={data} label="配色" />
      <tbody>
        {data.matrix.map((row, index) => (
          <tr key={data.colors[index]}>
            <th scope="row">{short(data.colors[index])}</th>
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
    </Table>
  );
}

export function FlowerMatrix({ data, selection, onPick }: MatrixProps) {
  const recipe = selection?.kind === "cell" ? null : selection;
  return (
    <Table id="dye-flowers" className={`${styles["dye-grid"]} ${styles["dye-families"]}`}>
      <caption>花卉系列 × 染发匹配色</caption>
      <MatrixHead data={data} label="系列" />
      <tbody>
        {data.families.map((family) => (
          <tr key={family.id ?? "other"}>
            <th scope="row">{family.name}</th>
            {data.colors.map((tag) => {
              const count = family.counts.get(tag) ?? 0;
              if (!count)
                return (
                  <td key={tag} aria-label="无花材">
                    ·
                  </td>
                );
              const cell = { kind: "cell", familyId: family.id, tag } as const;
              const linked = recipe?.group && usesColor(recipe, tag);
              return (
                <td key={tag}>
                  <button
                    type="button"
                    className={styles["dye-cell"]}
                    style={ink(data.singleByColor.get(tag)?.group?.color)}
                    aria-label={`${family.name} × ${tag}，${count} 种${linked ? "，匹配当前配方" : ""}`}
                    aria-pressed={sameSelection(selection, cell)}
                    data-hit={linked || undefined}
                    data-dim={(recipe && !linked) || undefined}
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
  );
}
