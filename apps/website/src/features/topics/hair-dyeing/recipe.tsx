import { Fragment } from "react";
import { RecordImage } from "@/features/omnidex/record-image";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import type { DyeGroup, Flower } from "./model";
import styles from "./topic.module.css";

export function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger size="sm" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {Object.entries(options).map(([key, name]) => (
            <SelectItem key={key} value={key}>
              {name}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function ColorStrip({ group }: { group: DyeGroup }) {
  return (
    <span
      className={styles["dye-strip"]}
      aria-label={`${group.name}，${group.swatches.length} 个色块`}
    >
      {group.swatches.map((color, index) => (
        <i key={index} style={{ backgroundColor: color }} />
      ))}
    </span>
  );
}

export function FlowerImage({ flower }: { flower: Flower }) {
  return (
    <RecordImage
      key={flower.id}
      image={flower.image}
      name=""
      inset="none"
      background="none"
      fallback="icon"
      className="size-full"
    />
  );
}

export function Recipe({
  slots,
  tags,
  group,
  missing,
  message,
  choices,
  onPick,
}: {
  slots: readonly (Flower | null)[];
  tags: string[];
  group: DyeGroup | null;
  missing: boolean;
  message: string;
  choices: Flower[][];
  onPick: (slot: number, flower: Flower) => void;
}) {
  return (
    <section className={styles["dye-recipe"]} aria-label="当前配方">
      <header>
        <h1>染发</h1>
        <details>
          <summary>染发规则</summary>
          <ul>
            <li>单色花取自身花色，双色花先按规则折算成一个染发匹配色。</li>
            <li>一朵花可以单独使用。双花配方使用两种不同花材，可跨系列，交换顺序结果相同。</li>
            <li>
              鲜花用于整体发色，挑染使用魔发泡泡。色带列出该色系的候选色块，各发型的区域、色组和费用见发型详情。
            </li>
          </ul>
        </details>
      </header>
      {slots.length > 0 && (
        <div className={styles["dye-equation"]}>
          {slots.map((flower, index) => (
            <Fragment key={index}>
              {index > 0 && <span className={styles["dye-operator"]}>＋</span>}
              <div className={styles["dye-specimen"]}>
                <span className={styles["dye-portrait"]}>
                  {flower ? <FlowerImage flower={flower} /> : "∅"}
                </span>
                {flower && choices[index]?.length > 1 ? (
                  <Choice
                    label={`更换第 ${index + 1} 种花材`}
                    value={String(flower.id)}
                    options={Object.fromEntries(choices[index].map((item) => [item.id, item.name]))}
                    onChange={(id) => {
                      const next = choices[index].find((item) => item.id === Number(id));
                      if (next) onPick(index, next);
                    }}
                  />
                ) : (
                  <strong>{flower?.name ?? "暂无花材"}</strong>
                )}
                {flower && <small>花色 {flower.petals.join("、")}</small>}
                <small>匹配{tags[index] ?? "色未知"}</small>
              </div>
            </Fragment>
          ))}
          <span className={styles["dye-operator"]}>→</span>
          <div className={styles["dye-result"]}>
            <strong>{group?.name ?? "无配方"}</strong>
            {group && <ColorStrip group={group} />}
            <small>{!group ? "未配置规则" : missing ? "有规则，缺花材" : "整体发色"}</small>
          </div>
        </div>
      )}
      <p aria-live="polite">{message}</p>
    </section>
  );
}
