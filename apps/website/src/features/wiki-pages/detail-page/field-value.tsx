import { TagLink } from "@/features/entry-relations/links";
import { DetailSectionLink } from "./use-detail-toc";
import { EntryList, InlineEntryList } from "./entry-list";
import type { DetailField, DetailTag } from "./field-model";

export function DetailTags({ tags, label }: { tags: readonly DetailTag[]; label?: string }) {
  return (
    <ul aria-label={label} className="flex flex-wrap items-center gap-x-1.5">
      {tags.map(({ key, name, destination }) => (
        <li className="flex min-h-8 items-center" key={key}>
          <TagLink name={name} destination={destination} />
        </li>
      ))}
    </ul>
  );
}

export function FieldValue({ field }: { field: DetailField }) {
  switch (field.kind) {
    case "text":
      return <p className="py-1.5 whitespace-pre-line">{field.value}</p>;
    case "textList":
      return (
        <ul className="flex flex-wrap gap-x-1 py-1.5">
          {field.value.map((text, index) => (
            <li key={index} className="max-w-full min-w-0 whitespace-pre-line">
              {text}
              {index < field.value.length - 1 && (
                <span aria-hidden="true" className="text-muted-foreground">
                  {field.separator}
                </span>
              )}
            </li>
          ))}
        </ul>
      );
    case "quantity":
      return (
        <p className="py-1.5 tabular-nums">
          {field.hash ? (
            <DetailSectionLink section={field.hash} className="inline-link">
              {field.value}
            </DetailSectionLink>
          ) : (
            field.value
          )}
        </p>
      );
    case "tags":
      return <DetailTags tags={field.value} />;
    case "inlineEntries":
    case "entries":
      return (
        <>
          {field.kind === "inlineEntries" ? (
            <InlineEntryList entries={field.value} label={field.label} />
          ) : (
            <EntryList entries={field.value} />
          )}
          {field.note && <p className="type-caption text-muted-foreground">{field.note}</p>}
        </>
      );
    case "content":
      return field.value;
  }
}
