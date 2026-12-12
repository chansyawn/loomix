import { m } from "@/paraglide/messages.js";
import { LayoutGridIcon, TableIcon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import type { ListLayout } from "./layout";

export function ListLayoutToggle({
  title,
  layout,
  onLayoutChange,
  disabled = false,
}: {
  title: string;
  layout: ListLayout;
  onLayoutChange?: (value: ListLayout) => void;
  disabled?: boolean;
}) {
  return (
    <ToggleGroup
      aria-label={m.view_layout({ title })}
      spacing={1}
      value={[layout]}
      disabled={disabled}
      onValueChange={([value]) => {
        if (value === "grid" || value === "table") onLayoutChange?.(value);
      }}
    >
      <ToggleGroupItem value="grid" aria-label={m.card_view()}>
        <LayoutGridIcon />
      </ToggleGroupItem>
      <ToggleGroupItem value="table" aria-label={m.list_view()}>
        <TableIcon />
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
