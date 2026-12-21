import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { cn } from "cn";
import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";

function Accordion({ className, ...props }: AccordionPrimitive.Root.Props) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn("flex w-full flex-col overflow-hidden rounded-2xl border", className)}
      {...props}
    />
  );
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("group/accordion-item not-last:border-b data-open:bg-muted/50", className)}
      {...props}
    />
  );
}

function AccordionTrigger({
  className,
  action,
  inline = false,
  ...props
}: AccordionPrimitive.Trigger.Props & { action?: ReactNode; inline?: boolean }) {
  return (
    <div
      className={cn("flex min-w-0 items-center gap-3", !inline && "relative min-h-12 px-4 py-2")}
    >
      <AccordionPrimitive.Header className="min-w-0 flex-1">
        <AccordionPrimitive.Trigger
          data-slot="accordion-trigger"
          className={cn(
            "flex w-full min-w-0 items-center gap-x-2 gap-y-1 text-start text-sm font-medium wrap-anywhere outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset disabled:after:hidden aria-disabled:pointer-events-none aria-disabled:opacity-50",
            className,
          )}
          {...props}
        />
      </AccordionPrimitive.Header>
      {action && <div className="relative shrink-0">{action}</div>}
      <ChevronDownIcon
        aria-hidden="true"
        data-slot="accordion-trigger-icon"
        className="pointer-events-none size-4 shrink-0 text-muted-foreground group-data-open/accordion-item:rotate-180"
      />
    </div>
  );
}

function AccordionContent({ className, children, ...props }: AccordionPrimitive.Panel.Props) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className="overflow-hidden px-4 text-sm data-open:animate-accordion-down data-closed:animate-accordion-up"
      {...props}
    >
      <div
        className={cn(
          "h-(--accordion-panel-height) pt-0 pb-4 data-ending-style:h-0 data-starting-style:h-0 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-4",
          className,
        )}
      >
        {children}
      </div>
    </AccordionPrimitive.Panel>
  );
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
