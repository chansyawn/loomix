import { neighborRewardLevels } from "@loomix/schema/neighbors";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { RewardLink } from "@/features/entry-relations/reward-item";
import { rewardTitleForms } from "@/features/entry-relations/reward-title";
import { DetailSectionLink } from "@/features/wiki-pages/detail-page/use-detail-toc";
import { HintTooltip } from "@/ui/components/tooltip";
import { exclusiveAnchor, RewardCardLink } from "./exclusive-link";
import type { NeighborRewards } from "./reward-data";
import { Badge } from "@/ui/components/badge";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
import type { NeighborDetail } from "./data";

type BondLevel = NeighborDetail["bondLevels"][number];

function UpgradeConditions({ level, conditions }: Pick<BondLevel, "level" | "conditions">) {
  if (level === 1) return m.initial_level();
  if (!conditions.length) return "—";
  return (
    <div className="grid gap-2">
      {conditions.map((condition, index) => (
        <div key={index} className="grid gap-0.5">
          {condition.title && <span>{condition.title}</span>}
          {condition.routes.length > 1 && (
            <span className="type-caption text-muted-foreground">{m.choose_one()}</span>
          )}
          {condition.routes.map((route) => (
            <span key={route}>{route}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

type Exclusive = NonNullable<NeighborRewards["exclusive"]>;

function BondTitle({ titles }: Pick<Exclusive, "titles">) {
  const prefix = titles.find((part) => part.displayKind === "titlePrefix");
  const suffix = titles.find((part) => part.displayKind === "titleSuffix");
  if (!prefix || !suffix || titles.length !== 2)
    return titles.map((title) => (
      <span key={title.id} id={exclusiveAnchor(title.id)} tabIndex={-1} data-anchor-highlight="">
        <RewardLink item={title} inline />
      </span>
    ));
  const label = rewardTitleForms(m.neighbor_title({ prefix: prefix.name, suffix: suffix.name }));
  return (
    <span
      id={exclusiveAnchor(prefix.id)}
      tabIndex={-1}
      data-anchor-highlight=""
      className="w-fit max-w-full"
    >
      <span
        id={exclusiveAnchor(suffix.id)}
        tabIndex={-1}
        data-anchor-highlight=""
        className="inline-block max-w-full"
      >
        <HintTooltip
          label={label}
          content={
            <span className="grid gap-1">
              <span>
                {m.title_prefix()} · {rewardTitleForms(prefix.name)}
              </span>
              <span>
                {m.title_suffix()} · {rewardTitleForms(suffix.name)}
              </span>
            </span>
          }
        >
          {label}
        </HintTooltip>
      </span>
    </span>
  );
}

function Unlocks({
  level,
  unlocks,
  exclusive,
}: Pick<BondLevel, "level" | "unlocks"> & Pick<NeighborRewards, "exclusive">) {
  const cards = level === neighborRewardLevels.inspoCard && exclusive?.furniture;
  const recipe = level === neighborRewardLevels.recipe && exclusive?.recipe;
  const clothing = level === neighborRewardLevels.clothing ? exclusive?.clothing : null;
  const titles = level === neighborRewardLevels.title ? exclusive?.titles : null;
  if (!unlocks.length && !cards && !recipe && !clothing?.length && !titles?.length) return "—";
  return (
    <ul className="grid gap-2">
      {unlocks.map((unlock, index) => (
        <li key={index} className="grid gap-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 type-name">
            {unlock.personal && <Badge>{m.exclusive()}</Badge>}
            <span>{unlock.name ?? m.unnamed_ability()}</span>
          </div>
          {titles && titles.length > 0 && !unlock.personal ? (
            <BondTitle titles={titles} />
          ) : (
            unlock.description && <p className="text-muted-foreground">{unlock.description}</p>
          )}
          {unlock.additionalRequirement && <p>{unlock.additionalRequirement.description}</p>}
        </li>
      ))}
      {titles && titles.length > 0 && !unlocks.some((unlock) => !unlock.personal) && (
        <li>
          <BondTitle titles={titles} />
        </li>
      )}
      {cards && (
        <li className="flex flex-wrap items-center gap-x-2">
          <span>{m.bond_card_event()}</span>
          <DetailSectionLink section="companion-gifts" className="chapter-link">
            {m.companion_gifts()}
            <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0" />
          </DetailSectionLink>
        </li>
      )}
      {recipe && (
        <li className="grid gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="type-name">{m.secret_recipe()}</span>
            <span className="type-caption text-muted-foreground">{m.neighbor_event()}</span>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <span
              id={exclusiveAnchor(recipe.dish.id)}
              data-anchor-highlight=""
              tabIndex={-1}
              className="min-w-0"
            >
              <RewardLink item={recipe.dish} inline />
            </span>
            <RewardCardLink item={recipe.card} />
          </div>
        </li>
      )}
      {clothing && clothing.length > 0 && (
        <li className="grid gap-1">
          <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-1">
            {clothing.map((item) => (
              <span
                key={item.id}
                id={exclusiveAnchor(item.id)}
                tabIndex={-1}
                data-anchor-highlight=""
                className="min-w-0"
              >
                <RewardLink item={item} inline />
              </span>
            ))}
          </div>
          <p className="type-caption text-muted-foreground">{m.bond_clothing_hint()}</p>
        </li>
      )}
    </ul>
  );
}

export function NeighborBondSection({
  levels,
  exclusive,
}: { levels: BondLevel[] } & Pick<NeighborRewards, "exclusive">) {
  return (
    <div id="personal-gifts" tabIndex={-1} data-anchor-highlight="">
      <DetailComparison
        label={m.bond_requirements_hint()}
        rows={levels}
        getKey={(row) => row.level}
        identity={{
          label: m.bond(),
          width: "15%",
          render: ({ level }) => <span className="tabular-nums">{m.number_level({ level })}</span>,
        }}
        columns={[
          {
            label: m.bond_upgrade(),
            shortLabel: m.bond_upgrade_short(),
            width: "32%",
            render: (row) => <UpgradeConditions level={row.level} conditions={row.conditions} />,
          },
          {
            label: m.unlock_content(),
            shortLabel: m.unlock_content_short(),
            render: (row) => (
              <Unlocks level={row.level} unlocks={row.unlocks} exclusive={exclusive} />
            ),
          },
        ]}
      />
    </div>
  );
}
