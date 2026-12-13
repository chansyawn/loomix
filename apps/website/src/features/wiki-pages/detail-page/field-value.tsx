import { m } from "@/paraglide/messages.js";
import { TagLink, textLinkClass } from "@/features/entry-relations/links";
import { DetailSectionLink } from "./use-detail-toc";
import { Button } from "@/ui/components/button";
import { ChevronDownIcon } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/ui/components/collapsible";
import { EntryList, InlineEntryList } from "./entry-list";
import type { DetailField } from "./field-model";

export function FieldValue({ field }: { field: DetailField }) {
  switch (field.kind) {
    case "text":
      return <p className="py-1 whitespace-pre-line">{field.value}</p>;
    case "textList":
      return (
        <ul className="flex flex-wrap gap-x-1 py-1">
          {field.value.map((text, index) => (
            <li key={`${index}-${text}`} className="max-w-full min-w-0 whitespace-pre-line">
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
        <p className="py-1 tabular-nums">
          {field.hash ? (
            <DetailSectionLink section={field.hash} className={textLinkClass}>
              {field.value}
            </DetailSectionLink>
          ) : (
            field.value
          )}
        </p>
      );
    case "hint":
      return (
        <div
          role={field.live || field.retry ? "status" : undefined}
          className="py-1 whitespace-pre-line"
        >
          {field.value}
          {field.retry && (
            <Button variant="link" size="xs" className="ml-2" onClick={field.retry}>
              {m.retry()}
            </Button>
          )}
        </div>
      );
    case "tags":
      return (
        <ul className="flex flex-wrap gap-x-1.5">
          {field.value.map(({ key, name, destination }) => (
            <li className="flex min-h-8 items-center" key={key}>
              <TagLink name={name} destination={destination} />
            </li>
          ))}
        </ul>
      );
    case "inlineEntries":
      return <InlineEntryList entries={field.value} label={field.label} />;
    case "entries": {
      const moreLabel = field.value.length > 1 && field.moreLabel;
      return (
        <>
          <EntryList entries={moreLabel ? field.value.slice(0, 1) : field.value} />
          {moreLabel && (
            <Collapsible>
              <CollapsibleTrigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-auto min-h-7 max-w-full whitespace-normal"
                  />
                }
              >
                {m.with_detail({ label: moreLabel, detail: field.value.length - 1 })}
                <ChevronDownIcon
                  data-icon="inline-end"
                  aria-hidden="true"
                  className="group-aria-expanded/button:rotate-180"
                />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <EntryList entries={field.value.slice(1)} />
              </CollapsibleContent>
            </Collapsible>
          )}
          {field.note && <p className="text-xs/6 text-muted-foreground">{field.note}</p>}
        </>
      );
    }
    case "content":
      return field.value;
  }
}
