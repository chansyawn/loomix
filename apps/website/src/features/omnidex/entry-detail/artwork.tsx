import { PatternImage } from "@/features/construction/detail";
import { FruitArtwork } from "@/features/construction/fruit-artwork";
import { DetailPhoto, DetailSticker } from "@/features/wiki-pages/detail-page/artwork";
import { SeriesImage } from "../display/series-image";
import type { OmnidexDetailDocument } from "./document";

export function OmnidexArtwork({ entry, model }: Pick<OmnidexDetailDocument, "entry" | "model">) {
  const { category, detail } = model;
  const { image, name } = detail.record;
  if (category === "construction" && detail.view === "lucaFruits")
    return <FruitArtwork fruit={detail.record} detail />;
  if (category === "construction")
    return <PatternImage record={detail.record} view={detail.view} rarity={entry.rarity} />;
  if (category === "furniture" && detail.kind === "set")
    return <DetailPhoto image={image} alt={name} />;
  if ((category === "dishes" || category === "creatures") && detail.kind === "series")
    return (
      <SeriesImage
        cover={image}
        images={detail.items?.map((item) => item.image)}
        alt={name}
        tone={category === "dishes" ? "apricot" : "aqua"}
      />
    );
  return (
    <DetailSticker
      image={image}
      alt={name}
      compact={entry.utilityItem}
      backdrop={<span className="item-display-base" data-rarity={entry.rarity} />}
    />
  );
}
