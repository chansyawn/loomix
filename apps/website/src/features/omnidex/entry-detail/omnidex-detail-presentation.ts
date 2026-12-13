import type { DetailField, DetailPageProps } from "@/features/wiki-pages/detail-page/detail-page";

export type OmnidexDetailPresentation = Pick<DetailPageProps, "image" | "sections"> & {
  classification?: string | null;
  fields?: readonly DetailField[];
  sourceFields?: readonly DetailField[];
  resultFields?: readonly DetailField[];
  relatedFields?: readonly DetailField[];
};
