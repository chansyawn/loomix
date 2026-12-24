import { FieldGroup, Field, FieldLabel, FieldSet, FieldLegend } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { m } from "@/paraglide/messages.js";
import { indexCollectionMembers } from "@/features/omnidex/data/membership";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { OmnidexResults } from "@/features/omnidex/list";
import { useResource } from "@/features/resources/use-resource";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import { DishSeriesCard } from "./card";
import { loadDishes, type DishesTab } from "./data";
import { title, listPresentation } from "./list-presentation";
import { dishCardAttributes } from "./presentation";
import { queryDishes } from "./query";
import { emptyQuery, type DishesSearch, type DishView, type ViewQuery } from "./search";
import { dishesTableColumns } from "./table-columns";

async function loadDishMembers() {
  const { data } = await loadDishes("items");
  return indexCollectionMembers(data.series, (group) => group.dishIds, data.rows);
}

function strengthFilters(
  query: ViewQuery,
  update: (patch: Partial<ViewQuery>, replace?: boolean) => void,
) {
  const bounds = [
    ["minStrength", m.minimum(), "≥"],
    ["maxStrength", m.maximum(), "≤"],
  ] as const;
  return {
    chips: bounds
      .filter(([key]) => query[key] !== null)
      .map(([key, , symbol]) => ({
        key,
        label: m.filter_chip({ group: m.strength(), value: `${symbol} ${query[key]}` }),
        remove: () => update({ [key]: null }),
      })),
    fields: (
      <FieldSet className="mb-4">
        <FieldLegend>{m.strength()}</FieldLegend>
        <FieldGroup className="grid grid-cols-2">
          {bounds.map(([key, label]) => (
            <Field key={key}>
              <FieldLabel htmlFor={key}>{label}</FieldLabel>
              <Input
                id={key}
                type="number"
                min={0}
                step={1}
                value={query[key] ?? ""}
                onChange={(event) => {
                  const value = event.currentTarget.valueAsNumber;
                  if (
                    event.currentTarget.value === "" ||
                    (Number.isSafeInteger(value) && value >= 0)
                  )
                    update({ [key]: Number.isNaN(value) ? null : value }, true);
                }}
              />
            </Field>
          ))}
        </FieldGroup>
      </FieldSet>
    ),
  };
}

export function DishResults({
  data,
  search,
  onSearchChange,
}: {
  data: DishesTab<DishView>;
  search: DishesSearch;
  onSearchChange: ListSearchChange<DishesSearch>;
}) {
  const { view } = data;
  const { layout } = search;
  const result = queryDishes(data, search);
  const { query } = result;
  const members = useResource(
    view === "series" && layout === "table" ? loadDishMembers : undefined,
  );
  return (
    <OmnidexResults
      presentation={listPresentation(view)}
      label={view === "items" ? title() : m.dish_series()}
      layout={layout}
      onChange={(next, replace) => void onSearchChange({ ...next, view }, replace)}
      emptyQuery={emptyQuery}
      hasEntries={data.rows.length > 0}
      result={result}
      columns={dishesTableColumns(view, view === "items" ? data.series : undefined, members)}
      extraFilters={
        view === "items"
          ? strengthFilters(
              query,
              (patch, replace) =>
                void onSearchChange({ ...query, ...patch, view, layout }, replace),
            )
          : undefined
      }
      renderCard={(row) =>
        "difficulty" in row ? (
          <ItemDisplayCard
            item={row}
            subtitle={dishCardAttributes(row, query.sort.startsWith("difficulty-"))}
          />
        ) : (
          <DishSeriesCard series={row} />
        )
      }
    />
  );
}
