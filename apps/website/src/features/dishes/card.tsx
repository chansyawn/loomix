import { SeriesCard } from "@/features/omnidex/display/series-card";
import { m } from "@/paraglide/messages.js";
import type { DishesTab } from "./data";

export function DishSeriesCard({ series }: { series: DishesTab<"series">["rows"][number] }) {
  return (
    <SeriesCard
      series={series}
      images={series.preview.map((member) => member.image)}
      subtitle={series.memberCount === null ? null : m.dish_count({ count: series.memberCount })}
      tone="apricot"
    />
  );
}
