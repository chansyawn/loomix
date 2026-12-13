import { m } from "@/paraglide/messages.js";
import { SearchXIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { PageEmpty } from "../page-states";

export function ListEmpty({ title, onClear }: { title: string; onClear?: () => void }) {
  if (!onClear) return <PageEmpty title={m.list_empty({ title })} />;
  return (
    <PageEmpty
      title={m.list_no_matches({ title })}
      icon={<SearchXIcon />}
      description={m.try_different_keywords()}
      action={
        <Button variant="secondary" onClick={onClear}>
          {m.clear_search_filters()}
        </Button>
      }
    />
  );
}
