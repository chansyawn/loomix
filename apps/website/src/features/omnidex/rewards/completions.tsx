import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { RewardLink, Rewards } from "@/features/entry-relations/reward-item";
import { ResourceImage } from "@/features/resources/resource-image";
import { SeasonMarked } from "@/features/seasons/marks";
import { OverflowListContent, OverflowListTrigger } from "@/ui/components/overflow-list";
import { Popover } from "@/ui/components/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { collectionLabels } from "../collection-labels";
import { SeriesImage } from "../display/series-image";
import { omnidexEntryLocation } from "../entry-location";
import { collectionAnchor, completionRequirement } from "./labels";
import type { CompletionResult } from "./query";
import styles from "./completions.module.css";

function CollectionArtwork({ collection }: { collection: CompletionResult }) {
  const { image, memberKind, members } = collection;
  if (image)
    return (
      <ResourceImage
        image={image}
        alt=""
        variant="thumbnail"
        className="aspect-auto size-full artwork-lift"
      />
    );
  return (
    <SeriesImage
      cover={null}
      images={members.map((member) => member.image)}
      tone={memberKind === "plant" ? "blush" : memberKind === "dish" ? "apricot" : "aqua"}
      variant="thumbnail"
    />
  );
}

function MatchingMembers({ items }: { items: CompletionResult["matchingMembers"] }) {
  const limit = 2;
  const label = m.matching_members();
  return (
    <TableRow className={styles.matches}>
      <TableCell colSpan={3}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="type-caption text-muted-foreground">{label}</span>
          {items.slice(0, limit).map((item) => (
            <RewardLink key={item.id} item={item} layout="inline" />
          ))}
          {items.length > limit && (
            <Popover>
              <OverflowListTrigger
                label={label}
                count={items.length}
                remaining={items.length - limit}
              />
              <OverflowListContent label={label} count={items.length}>
                {items.map((item) => (
                  <li key={item.id} className="min-w-0">
                    <RewardLink item={item} />
                  </li>
                ))}
              </OverflowListContent>
            </Popover>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function CompletionRow({ collection }: { collection: CompletionResult }) {
  const { id, memberKind, name, rewards, matchingMembers, themeSeasons } = collection;
  const requirement = completionRequirement(collection);
  return (
    <>
      <TableRow
        id={collectionAnchor(id)}
        data-anchor-highlight=""
        tabIndex={-1}
        className={matchingMembers.length ? styles.withMatches : undefined}
      >
        <TableHead scope="row">
          <SeasonMarked layout="table" themeSeasons={themeSeasons}>
            <EntryLink
              {...omnidexEntryLocation(collection)}
              className="group flex w-fit max-w-full items-center gap-2 rounded-sm focus-visible:control-focus @xl/page:gap-3"
            >
              <span className="relative isolate h-8 w-12 shrink-0 @xl/page:h-10 @xl/page:w-18">
                <CollectionArtwork collection={collection} />
              </span>
              <span className="min-w-0">
                <span className="block type-name link-label">{name}</span>
                <span className="mt-0.5 block type-caption text-muted-foreground">
                  {collectionLabels[memberKind].name}
                  <span className="tabular-nums @xl/page:hidden">
                    {" "}
                    · <span className="inline-block max-w-full">{requirement}</span>
                  </span>
                </span>
              </span>
            </EntryLink>
          </SeasonMarked>
        </TableHead>
        <TableCell className="@max-xl/page:hidden">
          <span className="tabular-nums">{requirement}</span>
        </TableCell>
        <TableCell>
          <Rewards entries={rewards} hideSingleQuantity />
        </TableCell>
      </TableRow>
      {matchingMembers.length > 0 && <MatchingMembers items={matchingMembers} />}
    </>
  );
}

export function Completions({ collections }: { collections: CompletionResult[] }) {
  return (
    <Table
      aria-label={m.completion_rewards()}
      className={styles.table}
      containerProps={{ className: "overflow-x-visible" }}
    >
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className="w-[58%] @xl/page:w-[46%]">
            <span>{m.name()}</span>
          </TableHead>
          <TableHead scope="col" className="w-1/5 @max-xl/page:hidden">
            {m.completion_requirement()}
          </TableHead>
          <TableHead scope="col" className="@max-xl/page:w-[42%]">
            <span>{m.reward_label()}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {collections.map((collection) => (
          <CompletionRow key={collection.id} collection={collection} />
        ))}
      </TableBody>
    </Table>
  );
}
