import { m } from "@/paraglide/messages.js";
import type { ConceptImage, ConceptValue } from "../data/concept-images";
import { resourceUrl } from "@/features/resources/reader";
import { cn } from "@/ui/lib/utils";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";

export function conceptField(label: string, values: readonly ConceptValue[]): DetailField {
  return {
    kind: "content",
    label,
    value: values.length ? (
      <p className="py-1 whitespace-pre-line">
        <ConceptValues values={values} />
      </p>
    ) : null,
  };
}

export function ConceptIcon({
  icon,
  className,
}: {
  icon?: ConceptImage | null;
  className?: string;
}) {
  if (!icon) return null;
  return (
    <img
      src={resourceUrl(icon.file)}
      alt=""
      width={20}
      height={20}
      loading="lazy"
      decoding="async"
      className={cn(
        "inline-block size-5 shrink-0 object-contain align-middle",
        icon.tone === "monochrome" && "journal-ink",
        className,
      )}
    />
  );
}

export function ConceptValues({ values }: { values: readonly ConceptValue[] }) {
  return values.map((value, index) => (
    <span key={value.label}>
      {index > 0 && m.list_separator()}
      <span className="inline-flex max-w-full items-center gap-1 wrap-anywhere">
        <ConceptIcon icon={value.icon} />
        <span className="self-baseline">{value.label}</span>
      </span>
    </span>
  ));
}
