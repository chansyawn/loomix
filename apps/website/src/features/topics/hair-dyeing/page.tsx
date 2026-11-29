import { useState } from "react";
import { Button } from "@/ui/components/button";
import { Checkbox } from "@/ui/components/checkbox";
import { SearchInput } from "@/ui/components/search-input";
import { ListEmpty } from "@/features/list-page/states";
import { createNameMatcher } from "@/infrastructure/name-search";
import type { ColorPair, DyeingTopic, Flower } from "./model";
import { pairIngredients, queryDyeing, type FlowerSelection } from "./query";
import { FlowerMatrix, PairMatrix } from "./matrices";
import { Choice, Recipe } from "./recipe";
import styles from "./topic.module.css";

function FlowerChoices({
  flowers,
  onPick,
}: {
  flowers: Flower[];
  onPick: (flower: Flower) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {flowers.map((flower) => (
        <Button key={flower.id} variant="outline" size="sm" onClick={() => onPick(flower)}>
          {flower.name}
        </Button>
      ))}
    </div>
  );
}

export function DyeingPage({ data }: { data: DyeingTopic }) {
  const [target, setTarget] = useState<number | null>(null);
  const [selection, setSelection] = useState<FlowerSelection | null>(null);
  const [pair, setPair] = useState<ColorPair | null>(
    () => data.pairs.find((entry) => entry.count > 0) ?? null,
  );
  const [ingredients, setIngredients] = useState<Flower[]>([]);
  const [keyword, setKeyword] = useState("");
  const [details, setDetails] = useState(true);
  if (!data.colors.length) return <ListEmpty title="染发" />;
  const result = queryDyeing(data, target, selection);
  const searching = Boolean(selection) || target !== null;
  const name =
    selection?.kind === "flower"
      ? selection.flower.name
      : selection
        ? `${selection.family} × ${selection.tag}`
        : "";
  const matchName = createNameMatcher(keyword);
  const matchingNames = keyword.trim()
    ? data.flowers.filter((flower) => matchName(flower.name))
    : [];
  const groupName = data.groups.find((group) => group.id === target)?.name;
  const scope = [name, groupName].filter(Boolean).join(" · ");

  function selectFlowers(next: FlowerSelection) {
    setSelection(next);
    setPair(null);
    setIngredients([]);
    setKeyword("");
  }
  function selectFlower(flower: Flower) {
    selectFlowers({ kind: "flower", flower });
  }
  function selectPair(next: ColorPair) {
    if (selection && !result.pairs.includes(next)) setSelection(null);
    setIngredients([]);
    setPair(next);
    setKeyword("");
  }
  function clear() {
    setTarget(null);
    setSelection(null);
    setPair(null);
    setIngredients([]);
    setKeyword("");
  }
  const single = !pair && searching ? result.singles[0] : undefined;
  const example = pair ?? (!single && searching ? result.pairs[0] : undefined);
  const preferred = [...ingredients, ...(selection ? result.flowers : [])];
  const slots = example ? pairIngredients(data, example, preferred) : single ? [single] : [];
  const group =
    example?.group ??
    (single ? data.groups.find((entry) => entry.id === single.singleGroup) : null) ??
    null;
  const tags = example ? [example.first, example.second] : single?.match ? [single.match] : [];
  const missing = slots.some((flower) => flower === null);
  const message = example
    ? !example.group
      ? "这两种匹配色没有双花规则。"
      : missing
        ? "规则已收录，当前花材无法凑齐这组配方。"
        : `${tags.join(" ＋ ")} 可染出${group?.name}。可在花名处更换同匹配色的花材。`
    : single
      ? `${single.name}单独使用即可染出${group?.name}。`
      : searching
        ? `${scope}没有可用的单花或双花配方。可更换花材或目标发色。`
        : "选择目标发色、花材或矩阵中的一个色对，查看配方。";
  return (
    <article className={styles["dye-topic"]}>
      <Recipe
        slots={slots}
        tags={tags}
        group={group}
        missing={missing}
        message={message}
        choices={
          example
            ? tags.map((tag, index) =>
                (data.byColor.get(tag) ?? []).filter(
                  (flower) => flower.id !== slots[1 - index]?.id,
                ),
              )
            : []
        }
        onPick={(index, flower) => {
          if (!example) return;
          const other = slots[1 - index];
          setIngredients(
            index === 0 ? [flower, ...(other ? [other] : [])] : [...(other ? [other] : []), flower],
          );
          if (
            !selection ||
            (selection.kind === "flower" && slots[index]?.id === selection.flower.id) ||
            (selection.kind === "cell" &&
              selection.flowers.some((item) => item.id === slots[index]?.id))
          )
            setSelection({ kind: "flower", flower });
          setPair(example);
        }}
      />
      <div className={styles["dye-controls"]}>
        <div className={styles["dye-control"]}>
          <span>目标发色</span>
          <Choice
            label="目标发色"
            value={target === null ? "all" : String(target)}
            options={{
              all: "全部色系",
              ...Object.fromEntries(data.groups.map((entry) => [entry.id, entry.name])),
            }}
            onChange={(next) => {
              setTarget(next === "all" ? null : Number(next));
              setPair(null);
              setIngredients([]);
            }}
          />
        </div>
        <SearchInput
          className="min-w-36 flex-1 sm:max-w-72"
          ariaLabel="搜索花材"
          placeholder="花材名称或拼音…"
          value={keyword}
          onValueChange={setKeyword}
        />
        <label className={styles["dye-control"]}>
          <Checkbox checked={details} onCheckedChange={setDetails} />
          格内详情
        </label>
        <Button variant="ghost" size="sm" onClick={clear}>
          清除联动
        </Button>
      </div>
      {keyword.trim() && (
        <section className={styles["dye-readout"]} aria-label="搜索结果">
          <h3>花材搜索 · {matchingNames.length} 种</h3>
          {matchingNames.length ? (
            <FlowerChoices flowers={matchingNames} onPick={selectFlower} />
          ) : (
            <p>没有找到花材，试试其他名称或拼音。</p>
          )}
        </section>
      )}
      {searching && (
        <section className={styles["dye-readout"]} aria-label="筛选结果">
          <h3 aria-live="polite">
            {scope} · {result.singles.length} 种单花 · {result.pairs.length} 种双花色对
          </h3>
          {selection?.kind === "cell" && (
            <>
              <p>选择格内的一朵花，查看它的配方</p>
              <FlowerChoices flowers={selection.flowers} onPick={selectFlower} />
            </>
          )}
          {target !== null && result.singles.length > 0 && (
            <>
              <p>单花可得{groupName}</p>
              <FlowerChoices flowers={result.singles} onPick={selectFlower} />
            </>
          )}
          {result.pairs.length > 0 && <p>染发矩阵已标出可用色对。点色对查看搭档。</p>}
        </section>
      )}
      <div className={styles["dye-matrices"]}>
        <PairMatrix
          data={data}
          active={pair}
          available={result.pairs}
          searching={searching}
          target={target}
          details={details}
          onPick={selectPair}
        />
        <FlowerMatrix
          data={data}
          details={details}
          pair={pair}
          selection={selection}
          onPick={(family, tag, flowers) =>
            flowers.length === 1
              ? selectFlower(flowers[0])
              : selectFlowers({ kind: "cell", family, tag, flowers })
          }
        />
      </div>
    </article>
  );
}
