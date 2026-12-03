import type { Quality } from "@loomix/schema/catalog";
import type { CatalogCategory } from "../category";

export interface CatalogEntrySummary {
  id: number;
  name: string;
  image: string | null;
  description: string | null;
  quality: Quality | null;
}

export type IngredientItem = CatalogEntrySummary & {
  catalogCategory: CatalogCategory;
  classification?: string | null;
  // 通用物品视图的浏览资格；菜谱的关联链接另由成品 ID 定位。
  browsable?: boolean;
  cookingProductId?: number;
  cardBackground?: string | null;
};

export type CategorizedRecord = CatalogEntrySummary & { category: string | null };
