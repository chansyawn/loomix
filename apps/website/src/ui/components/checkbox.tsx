import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { cn } from "cn";
import { CheckIcon, MinusIcon } from "lucide-react";
import { FieldChoice } from "./field";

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
    <FieldChoice
      className={className}
      disabled={disabled}
      inline={inline}
      control={<Checkbox {...props} disabled={disabled} />}
    >
      {children}
    </FieldChoice>
  );
}

export { Checkbox, CheckboxField };
