import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cn } from "cn";

function RadioGroup<Value>({ className, ...props }: RadioGroupPrimitive.Props<Value>) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn("grid gap-x-2 gap-y-0.5", className)}
      {...props}
    />
  );
}

function RadioGroupItem<Value>({ className, ...props }: RadioPrimitive.Root.Props<Value>) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      className={cn("peer control-radio", className)}
      render={(itemProps, { disabled }) => (
        <span {...itemProps} tabIndex={disabled ? -1 : itemProps.tabIndex} />
      )}
      {...props}
    >
      <RadioPrimitive.Indicator
        data-slot="radio-group-indicator"
        className="size-2 rounded-full bg-current forced-colors:border-4"
      />
    </RadioPrimitive.Root>
  );
}

export { RadioGroup, RadioGroupItem };
