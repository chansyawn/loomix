import type { DetailField, DetailPageProps } from "@/features/wiki-pages/detail-page/detail-page";
import type { DetailFieldGroup } from "@/features/wiki-pages/detail-page/detail-fields";

export type CatalogDetailPresentation = Pick<DetailPageProps, "image" | "sections"> & {
  classification?: string | null;
  classificationFields?: readonly DetailField[];
  fields?: readonly DetailField[];
  sourceFields?: readonly DetailField[];
  resultFields?: readonly DetailField[];
  relatedFields?: readonly DetailField[];
  encounterConditions?: DetailFieldGroup;
  consumptionEffects?: DetailFieldGroup;
};
