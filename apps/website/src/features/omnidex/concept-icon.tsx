import type { ConceptImage, ConceptValue } from "./concept-images";
import { resourceUrl } from "@/infrastructure/resources";
import { cn } from "@/ui/lib/utils";

export function ConceptIcon({ icon }: { icon?: ConceptImage | null }) {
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
        icon.tone === "monochrome" && "brightness-30 dark:brightness-100",
      )}
    />
  );
}

export function ConceptValues({ values }: { values: readonly ConceptValue[] }) {
  return values.map((value, index) => (
    <span key={value.label}>
      {index > 0 && "，"}
      <ConceptIcon icon={value.icon} /> {value.label}
    </span>
  ));
}
