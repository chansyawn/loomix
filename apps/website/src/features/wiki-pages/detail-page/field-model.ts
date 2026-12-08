import type { LinkComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { CardFaceData } from "@/features/resources/card-face-image";

type Destination = LinkComponentProps<"a">;
export type DetailTag = { key: string | number; name: string; destination?: Destination };
export type DetailEntry = {
  key: string | number;
  name: string;
  image?: string | null;
  cardFace?: CardFaceData;
  destination?: Destination;
  note?: string;
  links?: readonly { id: number; name: string; destination: Destination }[];
};
export type DetailField = {
  label: string;
  anchor?: string;
  fullWidth?: boolean;
  startRow?: boolean;
} & (
  | {
      kind: "text";
      value: string | null | undefined;
    }
  | { kind: "textList"; value: readonly string[]; separator: string }
  | { kind: "quantity"; value: string | number | null; hash?: string }
  | { kind: "hint"; value: string | null; retry?: () => void; live?: boolean }
  | { kind: "tags"; value: readonly DetailTag[] }
  | { kind: "entries"; value: readonly DetailEntry[]; moreLabel?: string; note?: string }
  | { kind: "inlineEntries"; value: readonly DetailEntry[] }
  | { kind: "content"; value: ReactNode }
);

export type DetailFieldGroup = {
  title: string;
  anchor?: string;
  titleHint?: string;
  maxColumns?: 2;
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

export function hintField(label: string, value: string | null): DetailField {
  return { kind: "hint", label, value };
}
