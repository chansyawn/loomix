import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { GroupName, MatchColor, ShadeSamples } from "./palette";
import type { FlowerDyeing } from "./model";
import type { FlowerDyeingResult } from "./query";

function Columns({
  first,
  second,
  third,
}: {
  first: ReactNode;
  second: ReactNode;
  third: ReactNode;
}) {
  return (
    <span className="@container/pair grid min-w-0 flex-1 grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.2fr)] items-center gap-2 wrap-anywhere">
      {first}
      {second}
      {third}
    </span>
  );
}

export function PairingHeader({ detail = false }: { detail?: boolean }) {
  return (
    <div
      className={
        detail
          ? "flex pe-6 type-caption text-muted-foreground"
          : "flex shrink-0 ps-2 pe-8 type-caption text-muted-foreground"
      }
      aria-hidden="true"
    >
      <Columns
        first={<span>{m.dye_partner_color()}</span>}
        second={<span>{m.available_hair_color()}</span>}
        third={<span>{m.dye_candidate_shades()}</span>}
      />
    </div>
  );
}

export function PairingRow({ result, data }: { result: FlowerDyeingResult; data?: FlowerDyeing }) {
  const { group, single, partners } = result;
  return (
    <Columns
      first={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 type-body">
          {single && <span>{m.use_alone()}</span>}
          {partners.map(({ tag, flowers }) => {
            const id = flowers[0].id;
            const flower = data?.flowersById.get(id);
            return data && flower ? (
              <MatchColor key={id} data={data} tag={flower.tag} />
            ) : (
              <span key={id}>{tag}</span>
            );
          })}
        </span>
      }
      second={<GroupName group={group} selectable={!!data} />}
      third={<ShadeSamples group={group} />}
    />
  );
}
