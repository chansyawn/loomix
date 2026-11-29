import { SwatchFace } from "@/features/clothing/swatch-face";
import { qualityNames } from "@/features/omnidex/quality";
import { FlowerImage } from "./flower-avatar";
import type { DyeFlower, DyeGroup, DyeingTopic, DyeRecipe } from "./model";
import { flowerChoices } from "./query";
import styles from "./topic.module.css";

export function CandidateShades({ group }: { group: DyeGroup }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">{group.swatches.length} 个候选色调</span>
      <div className="flex flex-wrap gap-1">
        {group.swatches.map((swatch, index) => (
          <span
            key={swatch.id}
            role="img"
            aria-label={`色调 ${index + 1}，${swatch.color}`}
            title={swatch.color}
          >
            <SwatchFace shape="color" color={swatch.color} className="block size-5" />
          </span>
        ))}
      </div>
    </div>
  );
}

export function FlowerName({ flower }: { flower: DyeFlower }) {
  return (
    <span className={styles["flower-name"]}>
      <FlowerImage flower={flower} />
      <span>{flower.name}</span>
      <small>{flower.quality === null ? "品阶未提供" : qualityNames[flower.quality]}</small>
    </span>
  );
}

export function MaterialGroup({ tag, flowers }: { tag: string; flowers: DyeFlower[] }) {
  return (
    <div className={styles["material-group"]}>
      <h4>
        {tag}匹配 <small>{flowers.length} 种</small>
      </h4>
      <ul>
        {flowers.map((flower) => (
          <li key={flower.id}>
            <FlowerName flower={flower} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RecipeMaterials({
  data,
  recipe,
  quality,
}: {
  data: DyeingTopic;
  recipe: DyeRecipe;
  quality: number | null;
}) {
  const tags =
    recipe.kind === "single" ? [recipe.tag] : [...new Set([recipe.first, recipe.second])];
  const instruction =
    recipe.kind === "single" ? "任选一种" : tags.length === 1 ? "任选两种不同花材" : "两组各选一种";
  return (
    <section className={styles["material-panel"]} aria-label="可用花材">
      <div className="flex items-baseline gap-3">
        <h3 className="font-semibold">可用花材</h3>
        <span className="text-xs text-muted-foreground">{instruction}</span>
      </div>
      <div className={styles["material-groups"]}>
        {tags.map((tag) => (
          <MaterialGroup key={tag} tag={tag} flowers={flowerChoices(data, tag, quality)} />
        ))}
      </div>
    </section>
  );
}
