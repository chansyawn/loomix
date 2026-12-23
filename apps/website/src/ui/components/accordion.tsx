import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { cn } from "cn";
import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";

function Accordion({ className, ...props }: AccordionPrimitive.Root.Props) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn("flex w-full min-w-0 flex-col divide-y divide-dashed", className)}
      {...props}
    />
  );
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("group/accordion-item min-w-0", className)}
      {...props}
    />
  );
}

function AccordionTitle({ children }: { children: ReactNode }) {
  return (
    <span className="min-w-0 type-name">
      <span className="group-data-open/accordion-item:journal-marker">{children}</span>
    </span>
  );
}

function AccordionTrigger({
  className,
  action,
  inline = false,
  ...props
}: AccordionPrimitive.Trigger.Props & { action?: ReactNode; inline?: boolean }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-2", !inline && "relative -mx-2")}>
      <AccordionPrimitive.Header className="min-w-0 flex-1">
        <AccordionPrimitive.Trigger
          data-slot="accordion-trigger"
          className={cn(
            "journal-shape control-feedback flex w-full min-w-0 items-center gap-x-2 gap-y-1 text-start text-sm font-medium wrap-anywhere before:inset-y-0.5 disabled:after:hidden aria-disabled:pointer-events-none aria-disabled:not-aria-expanded:opacity-50",
            inline
              ? "static isolation-auto before:-inset-x-2 after:absolute after:-inset-x-2 after:inset-y-0 after:rounded-lg focus-visible:outline-none focus-visible:after:control-focus"
              : "min-h-11 py-2 ps-2 pe-8",
            action !== undefined && "pe-24",
            className,
          )}
          {...props}
        />
      </AccordionPrimitive.Header>
      {action && <div className="absolute inset-e-8">{action}</div>}
      <ChevronDownIcon
        aria-hidden="true"
        data-slot="accordion-trigger-icon"
        className={cn(
          "pointer-events-none size-4 shrink-0 text-muted-foreground group-data-open/accordion-item:rotate-180",
          !inline && "absolute inset-e-2",
        )}
      />
    </div>
  );
}

function AccordionContent({
  className,
  children,
  contained = false,
  ...props
}: AccordionPrimitive.Panel.Props & { contained?: boolean }) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className={cn(
        "-mx-2 overflow-hidden px-2 text-sm",
        contained
          ? "flex min-h-0 flex-col"
          : "motion-safe:data-open:animate-accordion-down motion-safe:data-closed:animate-accordion-up",
      )}
      {...props}
    >
      <div className={cn(contained ? "flex min-h-0 flex-col pb-1" : "pt-1 pb-3", className)}>
        {children}
      </div>
    </AccordionPrimitive.Panel>
  );
}

export { Accordion, AccordionItem, AccordionTitle, AccordionTrigger, AccordionContent };
