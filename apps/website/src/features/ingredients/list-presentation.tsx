import { itemDisplayPresentation } from "../omnidex/item-display-card";

export const ingredientListPresentation = {
  toolbar: { title: "食材", searchLabel: "搜索食材名称", placeholder: "搜索食材名称或拼音…" },
  ...itemDisplayPresentation(),
};
