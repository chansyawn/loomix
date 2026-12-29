import { ZoomInIcon, ZoomOutIcon } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { Button } from "./button";

export function ZoomControls({
  label,
  className,
  zoomHint,
  onZoomIn,
  onZoomOut,
  fit,
}: {
  label: string;
  className?: string;
  zoomHint?: string;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  fit: { label: string; icon: ReactNode; onClick?: () => void };
}) {
  const actions = [
    { id: "in", label: m.zoom_in(), icon: <ZoomInIcon aria-hidden />, onClick: onZoomIn },
    { id: "out", label: m.zoom_out(), icon: <ZoomOutIcon aria-hidden />, onClick: onZoomOut },
    { id: "fit", ...fit },
  ];
  return (
    <div role="group" aria-label={label} className={cn("flex shrink-0 gap-1", className)}>
      {actions.map(({ id, label, icon, onClick }) => (
        <Button
          key={id}
          iconOnly
          size="sm"
          title={zoomHint && id !== "fit" ? `${label} · ${zoomHint}` : label}
          aria-label={label}
          disabled={!onClick}
          onClick={onClick}
        >
          {icon}
        </Button>
      ))}
    </div>
  );
}
