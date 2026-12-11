import { localizedLabel } from "@/features/localization/display-label";
import { m } from "@/paraglide/messages.js";
import { SearchXIcon, WifiOffIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/ui/components/empty";

export function ListEmpty({ title, onClear }: { title: string; onClear?: () => void }) {
  return (
    <Empty className="min-h-80">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchXIcon />
        </EmptyMedia>
        <EmptyTitle>
          <h2>
            {onClear
              ? m.list_no_matches({ title: localizedLabel(title) })
              : m.list_empty({ title: localizedLabel(title) })}
          </h2>
        </EmptyTitle>
        {onClear && <EmptyDescription>{m.try_different_keywords()}</EmptyDescription>}
      </EmptyHeader>
      {onClear && (
        <EmptyContent>
          <Button variant="secondary" onClick={onClear}>
            {m.clear_filters()}
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}

export function ListLoadError({ title, onRetry }: { title: string; onRetry: () => void }) {
  return (
    <Empty role="alert" className="min-h-80">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <WifiOffIcon />
        </EmptyMedia>
        <EmptyTitle>
          <h1>{title}</h1>
        </EmptyTitle>
        <EmptyDescription>{m.check_connection()}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={onRetry}>{m.reload()}</Button>
      </EmptyContent>
    </Empty>
  );
}
