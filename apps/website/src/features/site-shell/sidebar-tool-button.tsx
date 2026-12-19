import type { ComponentProps } from "react";
import { Button } from "@/ui/components/button";
import { useSidebar } from "./sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";

export function SidebarToolButton({
  label,
  title = label,
  ...props
}: ComponentProps<typeof Button> & { label: string }) {
  const { collapsed } = useSidebar();

  return (
    <Tooltip disabled={!collapsed}>
      <TooltipTrigger
        aria-label={label}
        title={collapsed ? undefined : title}
        render={<Button variant="ghost" size="icon" {...props} />}
      />
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
