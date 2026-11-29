import { cn } from "cn";
import { qualityBackgrounds, qualityNames } from "@/features/omnidex/quality";
import { resourceUrl } from "@/infrastructure/resources";
import { Avatar, AvatarFallback, AvatarImage } from "@/ui/components/avatar";
import type { DyeFlower } from "./model";

export function flowerLabel(flower: DyeFlower) {
  const quality = flower.quality === null ? "品阶未提供" : qualityNames[flower.quality];
  return `${flower.name}（${quality}）`;
}

export function FlowerImage({ flower }: { flower: DyeFlower }) {
  return (
    <Avatar size="sm" aria-hidden="true">
      {flower.image && (
        <AvatarImage src={resourceUrl(flower.image)} alt="" className="object-contain" />
      )}
      <AvatarFallback>{flower.name.slice(0, 1)}</AvatarFallback>
    </Avatar>
  );
}

export function FlowerAvatar({ flower, hidden }: { flower: DyeFlower; hidden: boolean }) {
  return (
    <span
      className={cn(
        "relative inline-flex rounded-full p-0.5 before:absolute before:inset-0.5 before:rounded-full before:bg-card",
        hidden && "invisible",
      )}
      style={{
        background: flower.quality === null ? "var(--border)" : qualityBackgrounds[flower.quality],
      }}
      title={flowerLabel(flower)}
      aria-hidden="true"
    >
      <FlowerImage flower={flower} />
    </span>
  );
}
