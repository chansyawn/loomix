import type { CSSProperties } from "react";
import { Table } from "@/ui/components/table";
import type { ColorPair, DyeingTopic, Flower } from "./model";
import { flowersInCell, type FlowerSelection } from "./query";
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

export function PairMatrix({
  data,
  active,
  available,
  searching,
  target,
  details,
  onPick,
}: {
  data: DyeingTopic;
  active: ColorPair | null;
  available: ColorPair[];
  searching: boolean;
  target: number | null;
  details: boolean;
  onPick: (pair: ColorPair) => void;
}) {
  const hits = new Set(available);
  return (
    <section id="dye-pairs" aria-labelledby="dye-pairs-title">
      <h2 id="dye-pairs-title">双色染发矩阵</h2>
      <p className={styles["dye-caption"]}>行、列是两种花材的匹配色。点交叉格查看结果和花材。</p>
      <Table className={styles["dye-grid"]} aria-label="双色染发矩阵">
        <MatrixHead data={data} label="配色" />
        <tbody>
          {data.matrix.map((row, index) => (
            <tr key={data.colors[index]}>
              <th scope="row">{short(data.colors[index])}</th>
              {row.map((pair, column) => {
                const label = `${data.colors[index]}＋${data.colors[column]}，${pair.group?.name ?? "无双花规则"}`;
                const related = searching && hits.has(pair);
                return (
                  <td key={data.colors[column]}>
                    <button
                      type="button"
                      className={styles["dye-cell"]}
                      style={ink(pair.group?.color)}
                      aria-label={`${label}${pair.group ? `，${pair.count} 组花材` : ""}`}
                      aria-pressed={pair === active}
                      title={label}
                      disabled={target !== null && pair.group?.id !== target}
                      data-dim={(searching && !related) || undefined}
                      data-hit={related || undefined}
                      data-missing={Boolean(pair.group && !pair.count) || undefined}
                      onClick={() => onPick(pair)}
                    >
                      <b>{pair.group ? short(pair.group.name) : "—"}</b>
                      {details && pair.group && (
                        <>
                          <ColorStrip group={pair.group} />
                          <small>{pair.count}</small>
                        </>
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Table>
      <p className={styles["dye-legend"]}>
        粗底线表示可用配方，斜纹表示有规则但缺花材，横线表示无双花规则。
        {details && "数字为花材组合数。"}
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
  pair,
  selection,
  onPick,
}: {
  data: DyeingTopic;
  details: boolean;
  pair: ColorPair | null;
  selection: FlowerSelection | null;
  onPick: (family: string, tag: string, flowers: Flower[]) => void;
}) {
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
                const linked = pair?.group && (tag === pair.first || tag === pair.second);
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
                      data-dim={(pair !== null && !linked) || undefined}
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
