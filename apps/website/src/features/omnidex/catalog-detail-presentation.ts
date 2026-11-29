import type { DetailField, DetailPageProps } from "@/features/detail-page/detail-page";
import type { DetailFieldGroup } from "../detail-page/detail-fields";

export type CatalogDetailPresentation = Pick<DetailPageProps, "image" | "sections"> & {
  classification?: string | null;
  fields?: readonly DetailField[];
  encounterConditions?: DetailFieldGroup;
  consumptionEffects?: DetailFieldGroup;
};
