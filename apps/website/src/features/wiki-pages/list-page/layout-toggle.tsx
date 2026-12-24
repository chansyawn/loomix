import { m } from "@/paraglide/messages.js";
import { LayoutGridIcon, TableIcon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import type { ListLayout } from "./layout";
import type { ReactNode } from "react";

export function ListLayoutToggle<Extra extends string = never>({
  title,
  layout,
  onLayoutChange,
  disabled = false,
  extra,
}: {
  title: string;
  layout: ListLayout | Extra;
  onLayoutChange?: (value: ListLayout | Extra) => void;
  extra?: { value: Extra; label: string; icon: ReactNode };
  disabled?: boolean;
}) {
  return (
    <ToggleGroup
      aria-label={m.view_layout({ title })}
      iconOnly
      value={[layout]}
      disabled={disabled}
      onValueChange={([value]) => {
        if (value === "grid" || value === "table") onLayoutChange?.(value);
        else if (extra && value === extra.value) onLayoutChange?.(extra.value);
      }}
    >
      <ToggleGroupItem value="grid" aria-label={m.card_view()} title={m.card_view()}>
        <LayoutGridIcon />
      </ToggleGroupItem>
      <ToggleGroupItem value="table" aria-label={m.list_view()} title={m.list_view()}>
        <TableIcon />
      </ToggleGroupItem>
      {extra && (
        <ToggleGroupItem value={extra.value} aria-label={extra.label} title={extra.label}>
          {extra.icon}
        </ToggleGroupItem>
      )}
    </ToggleGroup>
  );
}
