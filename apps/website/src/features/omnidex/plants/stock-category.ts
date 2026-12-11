import { m } from "@/paraglide/messages.js";
import type { PlantStock } from "./model";

export function stockCategoryLabel(kind: PlantStock["stockCategory"]) {
  switch (kind) {
    case "cropPlant":
      return m.plant_stock_crop();
    case "flowerPlant":
      return m.plant_stock_flower();
    case "growthStage":
      return m.plant_stock_growth();
  }
}
