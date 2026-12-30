import { useState, type ReactNode } from "react";
import { TicketIcon } from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";
import { RewardLink } from "@/features/entry-relations/reward-item";
import { GuideDialog } from "@/features/handbook/guide-dialog";
import { guidePages } from "@/features/handbook/guide-pages";
import { activityLocation } from "@/features/handbook/location";
import { NeighborAvatarLink } from "@/features/neighbors/avatar-link";
import { useResource } from "@/features/resources/use-resource";
import { SeasonIcons } from "@/features/seasons/marks";
import { seasonLocation } from "@/features/seasons/search";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { referenceNotes } from "@/features/wiki-pages/reference-notes";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/ui/components/popover";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/ui/components/sheet";
import { OverflowText } from "@/ui/components/overflow-text";
import { HintTooltip, Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { loadSeasonExample } from "./season-example";

export function LinkExamples() {
  const examples = useResource(loadSeasonExample);
  const sample = examples?.status === "ready" ? examples.value : undefined;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 type-body">
      {examples?.status === "error" && <Button onClick={examples.retry}>{m.reload()}</Button>}
      {sample && (
        <>
          <EntryLink {...seasonLocation(sample.season.id)} className="inline-link">
            {sample.season.name}
          </EntryLink>
          <RewardLink item={sample.season.currency} layout="inline" />
          <NeighborAvatarLink neighbor={sample.neighbor} />
          <SeasonIcons themeSeasons={sample.season.currency.themeSeasons} />
        </>
      )}
      <div className="flex items-center gap-1.5">
        <h3 className="type-name">{m.handbook_hangouts()}</h3>
        <GuideDialog
          subject={m.handbook_hangouts()}
          pages={[guidePages.encounters, guidePages.voyage]}
        />
      </div>
      <EntryLink {...activityLocation("hangouts")} className="inline-link">
        {m.hangout_view_rewards()}
      </EntryLink>
      <ReferenceBadge subject={m.starsea_flower_levels()} note={referenceNotes.isletFlowers()} />
      <HintTooltip label={m.season_after_label()} content={m.season_after()} />
      <HintTooltip label={m.pass_guide()} content={m.pass_tier_hint({ pass: m.travel_pass() })}>
        <span className="inline-flex min-h-6 items-center gap-1.5">
          <TicketIcon aria-hidden="true" className="size-4" />
          <span data-hint-label>{m.pass_guide()}</span>
        </span>
      </HintTooltip>
      {sample?.markedItem && (
        <div className="w-16 min-w-0">
          <OverflowText lines={1}>{sample.markedItem.name}</OverflowText>
        </div>
      )}
    </div>
  );
}

export function Overlays({ description, children }: { description: string; children: ReactNode }) {
  const [scope, setScope] = useState("items");
  const title = m.design_components();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Dialog>
        <DialogTrigger render={<Button />}>Dialog</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {children}
        </DialogContent>
      </Dialog>
      <Sheet>
        <SheetTrigger render={<Button />}>Sheet</SheetTrigger>
        <SheetContent className="max-w-md">
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription>{description}</SheetDescription>
          </SheetHeader>
          <SheetBody>{children}</SheetBody>
        </SheetContent>
      </Sheet>
      <Popover>
        <PopoverTrigger render={<Button />}>Popover</PopoverTrigger>
        <PopoverContent>
          <PopoverHeader>
            <PopoverTitle>{m.site_name()}</PopoverTitle>
            <PopoverDescription>{m.home_tagline()}</PopoverDescription>
          </PopoverHeader>
          {children}
        </PopoverContent>
      </Popover>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button />}>DropdownMenu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup
            aria-label={m.nav_plants()}
            value={scope}
            onValueChange={setScope}
          >
            <DropdownMenuRadioItem value="items" closeOnClick>
              {m.plant_items()}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="series" closeOnClick>
              {m.plant_series()}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Tooltip>
        <TooltipTrigger render={<Button />}>Tooltip</TooltipTrigger>
        <TooltipContent>{m.home_tagline()}</TooltipContent>
      </Tooltip>
    </div>
  );
}
