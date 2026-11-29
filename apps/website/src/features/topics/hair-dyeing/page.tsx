import { useState } from "react";
import { Button } from "@/ui/components/button";
import { Checkbox } from "@/ui/components/checkbox";
import { SearchInput } from "@/ui/components/search-input";
import { ListEmpty } from "@/features/list-page/states";
import { createNameMatcher } from "@/infrastructure/name-search";
import type { DyeingTopic, DyeRecipe, Flower } from "./model";
import { recipeIngredients, recipeTags, queryDyeing, type FlowerSelection } from "./query";
import { FlowerMatrix, DyeingMatrix } from "./matrices";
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
  const [active, setActive] = useState<DyeRecipe | null>(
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
    setActive(null);
    setIngredients([]);
    setKeyword("");
  }
  function selectFlower(flower: Flower) {
    selectFlowers({ kind: "flower", flower });
  }
  function selectRecipe(next: DyeRecipe) {
    if (next.kind === "single") {
      setIngredients(selection ? result.flowers : []);
      setSelection(null);
      if (next.group && !next.count) setTarget(next.group.id);
    } else {
      if (selection && !result.pairs.includes(next)) setSelection(null);
      setIngredients([]);
    }
    setActive(next);
    setKeyword("");
  }
  function clear() {
    setTarget(null);
    setSelection(null);
    setActive(null);
    setIngredients([]);
    setKeyword("");
  }
  const firstTag = result.singles[0]?.match;
  const firstSingle = firstTag ? data.singleByColor.get(firstTag) : undefined;
  const example = active ?? (searching ? (firstSingle ?? result.pairs[0]) : null);
  const preferred = [...ingredients, ...(selection ? result.flowers : [])];
  const slots = example ? recipeIngredients(data, example, preferred) : [];
  const group = example?.group ?? null;
  const tags = example ? recipeTags(example) : [];
  const missing = slots.some((flower) => flower === null);
  const singleChoices =
    active?.kind === "single" && active.count ? data.byColor.get(active.tag) : undefined;
  function changeIngredient(index: number, flower: Flower) {
    if (!example) return;
    setIngredients(
      slots.map((item, slot) => (slot === index ? flower : item)).filter((item) => item !== null),
    );
    const replaced = slots[index];
    const updateSelection =
      selection?.kind === "flower"
        ? replaced?.id === selection.flower.id
        : selection
          ? selection.flowers.some((item) => item.id === replaced?.id)
          : example.kind === "pair";
    if (updateSelection) setSelection({ kind: "flower", flower });
    setActive(example);
  }
  function recipeMessage() {
    if (!example)
      return searching
        ? `${scope}没有可用的单花或双花配方。可更换花材或目标发色。`
        : "选择目标发色、花材或矩阵中的一个格子，查看配方。";
    if (example.kind === "single") {
      if (!group) return `${example.tag}没有单花规则。`;
      if (missing)
        return `当前没有匹配${example.tag}的花材可单独染出${group.name}。${result.pairs.length ? "矩阵已标出可用的双花搭配。" : ""}`;
      return `${slots[0]?.name}单独使用即可染出${group.name}。`;
    }
    if (!group) return "这两种匹配色没有双花规则。";
    return missing
      ? "规则已收录，当前花材无法凑齐这组配方。"
      : `${tags.join(" ＋ ")} 可染出${group.name}。可在花名处更换同匹配色的花材。`;
  }
  return (
    <article className={styles["dye-topic"]}>
      <Recipe
        slots={slots}
        tags={tags}
        group={group}
        missing={missing}
        message={recipeMessage()}
        choices={tags.map((tag, index) =>
          (data.byColor.get(tag) ?? []).filter((flower) => flower.id !== slots[1 - index]?.id),
        )}
        onPick={changeIngredient}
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
              setActive(null);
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
          {target !== null && !singleChoices && result.singles.length > 0 && (
            <>
              <p>单花可得{groupName}</p>
              <FlowerChoices flowers={result.singles} onPick={selectFlower} />
            </>
          )}
          {result.pairs.length > 0 && <p>染发矩阵已标出可用色对。点色对查看搭档。</p>}
        </section>
      )}
      {singleChoices && active?.kind === "single" && (
        <section className={styles["dye-readout"]} aria-label="单花可用花材">
          <h3>
            {active.tag}单花 · {singleChoices.length} 种可用花材
          </h3>
          <FlowerChoices flowers={singleChoices} onPick={(flower) => changeIngredient(0, flower)} />
        </section>
      )}
      <div className={styles["dye-matrices"]}>
        <DyeingMatrix
          data={data}
          active={active}
          available={result}
          searching={searching}
          target={target}
          details={details}
          onPick={selectRecipe}
        />
        <FlowerMatrix
          data={data}
          details={details}
          active={active}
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
