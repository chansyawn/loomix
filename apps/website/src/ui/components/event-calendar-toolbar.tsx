import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "./button";

export interface MonthNavigation {
  monthTitle: string;
  onToday: () => void;
  onMonthChange: (step: number) => void;
}

export function EventCalendarToolbar({ monthTitle, onToday, onMonthChange }: MonthNavigation) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
      <h3 aria-live="polite" className="font-heading text-lg font-semibold">
        {monthTitle}
      </h3>
      <div className="flex items-center gap-1">
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => onMonthChange(-1)}
          aria-label="上个月"
        >
          <ChevronLeftIcon />
        </Button>
        <Button size="sm" variant="outline" onClick={onToday}>
          今天
        </Button>
        <Button size="icon-sm" variant="ghost" onClick={() => onMonthChange(1)} aria-label="下个月">
          <ChevronRightIcon />
        </Button>
      </div>
    </div>
  );
}
