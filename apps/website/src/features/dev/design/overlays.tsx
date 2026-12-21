import { useState } from "react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/ui/components/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { Section } from "./section";

export function Overlays() {
  const [scope, setScope] = useState("items");
  return (
    <Section title="Dialog · Sheet · Popover">
      <div className="flex flex-wrap items-center gap-3">
        <Dialog>
          <DialogTrigger render={<Button variant="secondary" />}>Dialog</DialogTrigger>
          <DialogContent
            showCloseButton={false}
            className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
          >
            <DialogHeader>
              <DialogTitle>{m.site_notice()}</DialogTitle>
              <DialogDescription>{m.notice_about({ site: m.site_name() })}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose render={<Button />}>{m.close()}</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Sheet>
          <SheetTrigger render={<Button variant="secondary" />}>Sheet</SheetTrigger>
          <SheetContent className="overflow-y-auto">
            <SheetHeader>
              <SheetTitle>{m.site_notice()}</SheetTitle>
              <SheetDescription>{m.notice_about({ site: m.site_name() })}</SheetDescription>
              <p className="text-sm text-muted-foreground">{m.notice_assets()}</p>
            </SheetHeader>
          </SheetContent>
        </Sheet>
        <Popover>
          <PopoverTrigger render={<Button variant="secondary" />}>Popover</PopoverTrigger>
          <PopoverContent>
            <PopoverHeader>
              <PopoverTitle>{m.site_name()}</PopoverTitle>
              <PopoverDescription>{m.home_tagline()}</PopoverDescription>
            </PopoverHeader>
          </PopoverContent>
        </Popover>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="secondary" />}>
            DropdownMenu
          </DropdownMenuTrigger>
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
          <TooltipTrigger render={<Button variant="secondary" />}>Tooltip</TooltipTrigger>
          <TooltipContent>{m.home_tagline()}</TooltipContent>
        </Tooltip>
      </div>
    </Section>
  );
}
