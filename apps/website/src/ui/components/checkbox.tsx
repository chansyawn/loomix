import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { cn } from "cn";
import { CheckIcon, MinusIcon } from "lucide-react";
import { Field, FieldLabel } from "./field";

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn("peer control-check", className)}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center [&>svg]:size-3.5 [&>svg]:stroke-3"
      >
        {props.indeterminate ? <MinusIcon /> : <CheckIcon />}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

function CheckboxField({
  children,
  className,
  disabled,
  inline = false,
  ...props
}: Omit<CheckboxPrimitive.Root.Props, "className"> & { className?: string; inline?: boolean }) {
  return (
    <Field
      orientation="horizontal"
      data-disabled={disabled || undefined}
      className={cn("min-w-0", className)}
    >
      <FieldLabel
        className={cn(
          "min-h-9 w-full min-w-0 self-stretch py-1.5 pe-2 font-normal wrap-anywhere hyphens-auto",
          inline ? "ps-1" : "ps-2",
          disabled ? "cursor-not-allowed" : "journal-shape control-feedback cursor-pointer",
        )}
      >
        <Checkbox {...props} disabled={disabled} />
        <span className="flex min-w-0 flex-1 items-center gap-1">{children}</span>
      </FieldLabel>
    </Field>
  );
}

export { Checkbox, CheckboxField };
