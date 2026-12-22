import type { ReactNode } from "react";
import { Button } from "@/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import { useSidebar } from "./sidebar";

export function SidebarToolMenu({
  label,
  value,
  icon,
  children,
}: {
  label: string;
  value?: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const { collapsed } = useSidebar();
  const title = value ? `${label} · ${value}` : label;
  if (collapsed) {
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger aria-label={title}>
          {icon}
          {label}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>{children}</DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger render={<Button iconOnly aria-label={title} title={title} />}>
        {icon}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}
