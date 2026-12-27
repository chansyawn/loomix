import type { LinkComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { GuideTarget } from "@/features/handbook/guide-pages";
import type { CardFaceData } from "@/features/resources/card-face-image";

type Destination = LinkComponentProps<"a">;
export type DetailTag = { key: string | number; name: string; destination?: Destination };
export type DetailEntry = {
  key: string | number;
  itemId?: number;
  name: string;
  image?: string | null;
  cardFace?: CardFaceData;
  rarity?: number | null;
  thumbnailSize?: "wide";
  destination?: Destination;
  note?: string;
};
export type DetailField = {
  label: string;
  hint?: string;
  anchor?: string;
  highlightAnchor?: boolean;
  wide?: boolean;
} & (
  | {
      kind: "text";
      value: string | null | undefined;
    }
  | { kind: "textList"; value: readonly string[]; separator: string }
  | { kind: "quantity"; value: string | number | null; hash?: string }
  | { kind: "tags"; value: readonly DetailTag[] }
  | { kind: "entries" | "inlineEntries"; value: readonly DetailEntry[]; note?: string }
  | { kind: "content"; value: ReactNode }
);

export type DetailFieldGroup = {
  title: string;
  guides?: readonly GuideTarget[];
  handbook?: ReactNode;
  anchor?: string;
  fields: readonly DetailField[];
};

export function textField(label: string, value: string | null | undefined): DetailField {
  return { kind: "text", label, value };
}

export function quantityField(
  label: string,
  value: string | number | null,
  hash?: string,
): DetailField {
  return { kind: "quantity", label, value, hash };
}
