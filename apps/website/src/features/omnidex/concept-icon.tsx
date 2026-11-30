import { createContext, useContext, type ReactNode } from "react";
import { resourceUrl } from "@/infrastructure/resources";
import { cn } from "@/ui/lib/utils";

export const ConceptIcons = createContext<Readonly<Record<string, string>>>({});

export function ConceptIcon({ name, fallback = null }: { name: string; fallback?: ReactNode }) {
  const file = useContext(ConceptIcons)[name];
  if (!file) return fallback;
  return (
    <img
      src={resourceUrl(file)}
      alt=""
      width={20}
      height={20}
      loading="lazy"
      decoding="async"
      className={cn(
        "inline-block size-5 shrink-0 object-contain align-middle",
        !name.startsWith("cookware:") &&
          !name.startsWith("habits:") &&
          "brightness-30 dark:brightness-100",
      )}
    />
  );
}

export function ConceptValues({ group, values }: { group: string; values: readonly string[] }) {
  return values.map((value, index) => (
    <span key={value}>
      {index > 0 && "，"}
      <ConceptIcon name={`${group}:${value}`} /> {value}
    </span>
  ));
}
