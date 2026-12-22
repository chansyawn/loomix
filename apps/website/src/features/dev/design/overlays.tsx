import { useState, type ReactNode } from "react";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { Section } from "./section";

export function Overlays({ description, children }: { description: string; children: ReactNode }) {
  const [scope, setScope] = useState("items");
  const title = m.design_components();
  return (
    <Section title="Dialog · Sheet · Popover · DropdownMenu · Tooltip">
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
    </Section>
  );
}
