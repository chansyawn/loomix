import { FunnelXIcon } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/ui/components/sheet";
import { ListFilterButton } from "./filter-button";
import { formatCount } from "./filter-count";

export function ListFilterSheet({
  title,
  total,
  selectedCount,
  onClear,
  children,
}: {
  title: ReactNode;
  total: number;
  selectedCount: number;
  onClear: () => void;
  children: ReactNode;
}) {
  const results = useRef<HTMLButtonElement>(null);
  return (
    <Sheet>
      <SheetTrigger render={<ListFilterButton count={selectedCount} />} />
      <SheetContent className="@container/filter w-[calc(100%-(--spacing(1.5)))] max-w-md **:data-[slot=filter-count]:min-w-[4.5ch]">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <SheetBody className="scrollbar-gutter-stable">{children}</SheetBody>
        <SheetFooter className="flex-row items-center">
          <Button
            aria-label={m.clear_filters()}
            title={m.clear_filters()}
            disabled={!selectedCount}
            onClick={() => {
              results.current?.focus({ preventScroll: true });
              onClear();
            }}
          >
            <FunnelXIcon className="@sm/filter:hidden" aria-hidden="true" />
            <span className="@max-sm/filter:hidden">{m.clear()}</span>
          </Button>
          <SheetClose ref={results} render={<Button variant="primary" className="ms-auto" />}>
            <span className="tabular-nums">
              {m.filter_view_results({ count: formatCount(total) })}
            </span>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
