import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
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
            <Link
              to="."
              hash={field.hash}
              search={true}
              state={true}
              resetScroll={false}
              className="underline underline-offset-4"
            >
              {field.value}
            </Link>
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
              <Badge
                variant="secondary"
                className="min-h-6 max-w-full wrap-anywhere whitespace-normal"
                render={destination && <Link {...destination} />}
              >
                {name}
              </Badge>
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
            <details>
              <summary className="cursor-pointer py-1">
                {m.with_detail({ label: moreLabel, detail: field.value.length - 1 })}
              </summary>
              <EntryList entries={field.value.slice(1)} />
            </details>
          )}
          {field.note && <p className="text-xs/6 text-muted-foreground">{field.note}</p>}
        </>
      );
    }
    case "content":
      return field.value;
  }
}
