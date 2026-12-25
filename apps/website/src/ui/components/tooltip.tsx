import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { InfoIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "cn";

function Tooltip({ ...props }: TooltipPrimitive.Root.Props) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />;
}

function TooltipTrigger({
  className,
  variant,
  delay = 250,
  ...props
}: TooltipPrimitive.Trigger.Props & { variant?: "hint" }) {
  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      delay={delay}
      className={(state) =>
        cn(
          variant === "hint"
            ? "inline-hint"
            : !props.render && "rounded-[inherit] focus-visible:control-focus",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

function TooltipContent({
  className,
  anchor,
  side = "top",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  children,
  ...props
}: TooltipPrimitive.Popup.Props &
  Pick<
    TooltipPrimitive.Positioner.Props,
    "anchor" | "align" | "alignOffset" | "side" | "sideOffset"
  >) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        anchor={anchor}
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className="isolate z-50"
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          className={cn(
            "z-50 inline-flex w-fit max-w-[min(20rem,var(--available-width))] tooltip-surface items-center gap-1.5 px-3 py-1.5 type-caption wrap-anywhere whitespace-normal has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-lg",
            className,
          )}
          {...props}
        >
          {children}
          <TooltipPrimitive.Arrow className="z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground data-[side=bottom]:top-1 data-[side=inline-end]:top-1/2! data-[side=inline-end]:-left-1 data-[side=inline-end]:translate-x-[1.5px] data-[side=inline-end]:-translate-y-1/2 data-[side=inline-start]:top-1/2! data-[side=inline-start]:-right-1 data-[side=inline-start]:translate-x-[-1.5px] data-[side=inline-start]:-translate-y-1/2 data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:translate-x-[-1.5px] data-[side=left]:-translate-y-1/2 data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:translate-x-[1.5px] data-[side=right]:-translate-y-1/2 data-[side=top]:-bottom-2.5" />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

export function HintTooltip({
  label,
  content,
  children,
  side,
}: {
  label: string;
  content: ReactNode;
  children?: ReactNode;
  side?: "top" | "bottom";
}) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        type="button"
        aria-label={label}
        aria-describedby={open ? tooltipId : undefined}
        closeOnClick={false}
        onClick={(event) => {
          const touch =
            event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType === "touch";
          if (touch) event.currentTarget.focus({ preventScroll: true });
          setOpen(touch ? !open : true);
        }}
        onBlur={() => setOpen(false)}
        variant={children ? "hint" : undefined}
        className={
          children
            ? "inline-flex max-w-full items-center text-start wrap-anywhere"
            : "inline-grid size-8 shrink-0 cursor-help place-items-center rounded-full align-middle text-muted-foreground hover:text-foreground data-popup-open:text-link"
        }
      >
        {children ?? <InfoIcon aria-hidden="true" className="size-4" />}
      </TooltipTrigger>
      <TooltipContent id={tooltipId} role="tooltip" side={side} sideOffset={8}>
        {content}
      </TooltipContent>
    </Tooltip>
  );
}

export { Tooltip, TooltipTrigger, TooltipContent };
