import type { CSSProperties } from "react";
import { Table } from "@/ui/components/table";
import type { DyeingTopic, DyeRecipe, Flower } from "./model";
import { flowersInCell, recipeTags, type FlowerSelection, type queryDyeing } from "./query";
import { ColorStrip, FlowerImage } from "./recipe";
import styles from "./topic.module.css";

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
            <i className={styles["dye-dot"]} style={ink(data.paint.get(tag))} />
            {short(tag)}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function RecipeCell({
  recipe,
  active,
  related,
  searching,
  target,
  details,
  onPick,
}: {
  recipe: DyeRecipe;
  active: boolean;
  related: boolean;
  searching: boolean;
  target: number | null;
  details: boolean;
  onPick: (recipe: DyeRecipe) => void;
}) {
  const { group, count } = recipe;
  const single = recipe.kind === "single";
  const kind = single ? "单花" : "双花";
  const missing = Boolean(group && !count);
  const label = `${kind} ${recipeTags(recipe).join("＋")}，${group ? `${group.name}，${count}${single ? " 种花材" : " 组花材"}` : `无${kind}规则`}`;
  return (
    <button
      type="button"
      className={styles["dye-cell"]}
      style={ink(group?.color)}
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={target !== null && group?.id !== target}
      data-kind={recipe.kind}
      data-dim={(searching && !related) || undefined}
      data-hit={related || undefined}
      data-missing={missing || undefined}
      onClick={() => onPick(recipe)}
    >
      {recipe.kind === "pair" && recipe.first === recipe.second && <small>双花</small>}
      <b>{single && missing ? "暂无" : group ? short(group.name) : "—"}</b>
      {details && group && (
        <>
          <ColorStrip group={group} />
          <small>{count}</small>
        </>
      )}
    </button>
  );
}

export function DyeingMatrix({
  data,
  active,
  available,
  searching,
  target,
  details,
  onPick,
}: {
  data: DyeingTopic;
  active: DyeRecipe | null;
  available: ReturnType<typeof queryDyeing>;
  searching: boolean;
  target: number | null;
  details: boolean;
  onPick: (recipe: DyeRecipe) => void;
}) {
  const pairs = new Set(available.pairs);
  const singleTags = new Set(available.singles.map((flower) => flower.match));
  return (
    <section id="dye-pairs" aria-labelledby="dye-pairs-title">
      <h2 id="dye-pairs-title">染发配色矩阵</h2>
      <p className={styles["dye-caption"]}>
        对角线看单花，其余交叉格看两种花材的匹配色搭配。点格子查看配方。
      </p>
      <Table className={styles["dye-grid"]} aria-labelledby="dye-pairs-title">
        <MatrixHead data={data} label="配色" />
        <tbody>
          {data.matrix.map((row, index) => (
            <tr key={data.colors[index]}>
              <th scope="row">{short(data.colors[index])}</th>
              {row.map((pair, column) => {
                const single = index === column ? data.singleByColor.get(pair.first) : null;
                const entries = single ? (pair.group ? [single, pair] : [single]) : [pair];
                return (
                  <td key={data.colors[column]}>
                    {entries.map((recipe) => (
                      <RecipeCell
                        key={recipe.kind}
                        recipe={recipe}
                        active={recipe === active}
                        related={
                          searching &&
                          (recipe.kind === "single"
                            ? singleTags.has(recipe.tag)
                            : pairs.has(recipe))
                        }
                        searching={searching}
                        target={target}
                        details={details}
                        onPick={onPick}
                      />
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Table>
      <p className={styles["dye-legend"]}>
        虚线框表示单花，粗底线表示可用配方，斜纹表示有规则但缺花材，横线表示无规则。
        {details && "单花格的数字为花材种数，双花格为花材组合数。"}
      </p>
      <a className={styles["dye-jump"]} href="#dye-flowers">
        查看花材矩阵 ↓
      </a>
    </section>
  );
}

export function FlowerMatrix({
  data,
  details,
  active,
  selection,
  onPick,
}: {
  data: DyeingTopic;
  details: boolean;
  active: DyeRecipe | null;
  selection: FlowerSelection | null;
  onPick: (family: string, tag: string, flowers: Flower[]) => void;
}) {
  const linkedTags = active?.group ? recipeTags(active) : [];
  return (
    <section id="dye-flowers" aria-labelledby="dye-flowers-title">
      <h2 id="dye-flowers-title">花卉系列 × 染发匹配色</h2>
      <p className={styles["dye-caption"]}>
        {data.families.length} 个系列 · {data.flowers.length} 种花材。点有数字的格子反查配方。
      </p>
      <Table
        className={`${styles["dye-grid"]} ${styles["dye-families"]}`}
        aria-labelledby="dye-flowers-title"
      >
        <MatrixHead data={data} label="系列" />
        <tbody>
          {data.families.map((family) => (
            <tr key={family.id ?? "other"}>
              <th scope="row">{family.name}</th>
              {data.colors.map((tag) => {
                const flowers = flowersInCell(family.flowers, tag);
                if (!flowers.length)
                  return (
                    <td key={tag} aria-label="无花材">
                      ·
                    </td>
                  );
                const linked = linkedTags.includes(tag);
                const selected =
                  selection?.kind === "flower"
                    ? flowers.some((flower) => flower.id === selection.flower.id)
                    : selection?.kind === "cell" &&
                      family.name === selection.family &&
                      tag === selection.tag;
                return (
                  <td key={tag}>
                    <button
                      type="button"
                      className={styles["dye-cell"]}
                      style={ink(data.paint.get(tag))}
                      aria-label={`${family.name} × ${tag}，${flowers.length} 种${linked ? "，匹配当前配方" : ""}`}
                      aria-pressed={Boolean(selected)}
                      data-hit={linked || undefined}
                      data-dim={(active !== null && !linked) || undefined}
                      onClick={() => onPick(family.name, tag, flowers)}
                    >
                      {details && (
                        <span className={styles["dye-thumb"]}>
                          <FlowerImage flower={flowers[0]} />
                        </span>
                      )}
                      <b>{flowers.length}</b>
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
              <td key={tag}>{data.byColor.get(tag)?.length ?? 0}</td>
            ))}
          </tr>
        </tfoot>
      </Table>
      <p className={styles["dye-legend"]}>粗底线标出当前配方需要的匹配色，圆点表示无花材。</p>
      <a className={styles["dye-jump"]} href="#dye-pairs">
        查看染发矩阵 ↑
      </a>
    </section>
  );
}
