import { m } from "@/paraglide/messages.js";
import { ChevronDownIcon } from "lucide-react";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import {
  gameplayAnchor,
  useGameplayAccordion,
} from "@/features/omnidex/entry-detail/gameplay-anchors";
import {
  GameplayRelationItem,
  RelationQuantity,
} from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { Button } from "@/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import type { VignetteDetail } from "./view";

type Requirement = VignetteDetail["requirements"][number];
type DisplayItem = Extract<Requirement["target"], { kind: "tags" }>["matches"][number];

const columns = [
  {
    get label() {
      return m.search_item();
    },
    className: "w-1/3",
  },
  {
    get label() {
      return m.example();
    },
    className: "w-44",
  },
  {
    get label() {
      return m.placement_rules();
    },
  },
];

function MatchingItems({ id, label, items }: { id: string; label: string; items: DisplayItem[] }) {
  return (
    <ul
      id={id}
      aria-label={m.matching_items_label({ label })}
      tabIndex={0}
      className="sticky inset-s-0 grid max-h-80 w-[100cqi] scrollbar-gutter-both grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-2 overflow-y-auto overscroll-y-contain py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      {items.map((item) => (
        <li key={item.id} className="min-w-0">
          <GameplayRelationItem
            name={item.name}
            media={cardFaceMedia(item.image, item.card?.face)}
            note={relatedItemLocation(item) ? undefined : m.no_entry()}
            destination={relatedItemLocation(item)}
          />
        </li>
      ))}
    </ul>
  );
}

function RequirementRows({
  requirement: { label, target, support, sizeLabel, quantity, examples, instructions },
  position,
  anchor,
  open,
  onToggle,
}: {
  requirement: Requirement;
  position: number;
  anchor: string;
  open: boolean;
  onToggle: () => void;
}) {
  const panel = `${anchor}-matches`;
  const name = target.kind === "item" ? (target.item?.name ?? m.unknown_item()) : label;
  const matches = target.kind === "tags" ? target.matches : [];
  const matchCount = matches.length;
  const expanded = matchCount > 0 && open;

  return (
    <>
      <TableRow id={anchor}>
        <TableHead scope="row" className="h-auto wrap-anywhere whitespace-normal">
          <div className="flex items-center gap-1">
            <span className="min-w-0 font-semibold">
              {name} <span className="whitespace-nowrap tabular-nums">x{quantity}</span>
            </span>
            {matchCount > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                aria-label={m.toggle_matching_items({
                  action: expanded ? m.collapse() : m.expand(),
                  name,
                  count: matchCount,
                })}
                aria-expanded={expanded}
                aria-controls={expanded ? panel : undefined}
                onClick={onToggle}
              >
                <span className="tabular-nums">{matchCount}</span>
                <ChevronDownIcon
                  data-icon="inline-end"
                  aria-hidden="true"
                  className="group-aria-expanded/button:rotate-180"
                />
              </Button>
            ) : target.kind === "tags" ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                <span className="sr-only">{m.matching_items()}</span>
                {matchCount}
              </span>
            ) : null}
          </div>
        </TableHead>
        <TableCell>
          {examples.length ? (
            <ul className="flex flex-col gap-1.5">
              {examples.map(({ item, quantity: exampleQuantity }, exampleIndex) => (
                <li key={`${item.id}-${exampleIndex}`}>
                  <GameplayRelationItem
                    name={item.name}
                    media={cardFaceMedia(item.image, item.card?.face)}
                    trailing={<RelationQuantity value={exampleQuantity} />}
                    variant="inline"
                    destination={relatedItemLocation(item)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
        <TableCell className="wrap-anywhere whitespace-normal">
          {sizeLabel || support || instructions.length ? (
            <ul className="flex flex-col gap-1">
              {sizeLabel && (
                <li>
                  {m.size()} {sizeLabel}
                </li>
              )}
              {support && (
                <li id={gameplayAnchor("vignette-support", position)}>
                  {m.put_on_support({ support })}
                </li>
              )}
              {instructions.map((instruction) => (
                <li key={instruction}>{instruction}</li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
      </TableRow>
      {expanded && (
        <TableRow>
          <td colSpan={columns.length}>
            <MatchingItems id={panel} label={name} items={matches} />
          </td>
        </TableRow>
      )}
    </>
  );
}

export function VignetteRequirements({ requirements }: { requirements: Requirement[] }) {
  const expansion = useGameplayAccordion(
    "requirement",
    requirements.map((_, index) => index + 1),
  );

  return (
    <div className="@container min-w-0">
      <Table aria-label={m.vignette_requirements()} className="min-w-md table-fixed">
        <TableHeader>
          <TableRow>
            {columns.map(({ label, className }) => (
              <TableHead key={label} scope="col" className={className}>
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {requirements.map((requirement, index) => {
            const position = index + 1;
            const anchor = gameplayAnchor("requirement", position);
            const open = expansion.value.includes(anchor);
            return (
              <RequirementRows
                key={anchor}
                requirement={requirement}
                position={position}
                anchor={anchor}
                open={open}
                onToggle={() =>
                  expansion.onValueChange(
                    open
                      ? expansion.value.filter((id) => id !== anchor)
                      : [...expansion.value, anchor],
                  )
                }
              />
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
