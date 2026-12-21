import { CheckIcon, SlidersHorizontalIcon } from "lucide-react";
import { useId, useState } from "react";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Checkbox } from "@/ui/components/checkbox";
import { Field, FieldLabel, FieldTitle } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { SearchInput } from "@/ui/components/search-input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { Overlays } from "./overlays";
import { Section } from "./section";

const variants = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const;
const sizes = ["xs", "sm", "default", "lg"] as const;

function Actions() {
  const [size, setSize] = useState<(typeof sizes)[number]>("default");
  const [variant, setVariant] = useState<(typeof variants)[number]>("default");
  const iconSize = size === "default" ? "icon" : (`icon-${size}` as const);
  return (
    <Section title="Button · Badge">
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup
          aria-label={m.size()}
          value={[size]}
          spacing={1}
          onValueChange={([value]) => {
            const next = sizes.find((option) => option === value);
            if (next) setSize(next);
          }}
        >
          {sizes.map((option) => (
            <ToggleGroupItem value={option} key={option}>
              {option}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={variant} size={size} disabled>
            <SlidersHorizontalIcon data-icon="inline-start" />
            {m.filter()}
          </Button>
          <Button variant={variant} size={iconSize} disabled aria-label={m.filter()}>
            <SlidersHorizontalIcon />
          </Button>
          <code className="text-xs text-muted-foreground">disabled</code>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 @md/page:grid-cols-3 @4xl/page:grid-cols-6">
        {variants.map((option) => (
          <div className="flex min-w-0 flex-col items-start gap-3" key={option}>
            <Button
              variant={option}
              size={size}
              aria-pressed={variant === option}
              onClick={() => setVariant(option)}
            >
              {variant === option ? (
                <CheckIcon data-icon="inline-start" />
              ) : (
                <SlidersHorizontalIcon data-icon="inline-start" />
              )}
              {option}
            </Button>
            <Badge variant={option}>{option}</Badge>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Inputs() {
  const id = useId();
  const [search, setSearch] = useState("");
  const [disabled, setDisabled] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const rarities = Object.fromEntries(rarityNames.map((name, index) => [String(index), name()]));
  return (
    <Section title="Field · Checkbox">
      <div className="flex flex-wrap gap-4">
        <Field orientation="horizontal" className="w-fit">
          <Checkbox id={`${id}-disabled`} checked={disabled} onCheckedChange={setDisabled} />
          <FieldLabel htmlFor={`${id}-disabled`}>disabled</FieldLabel>
        </Field>
        <Field orientation="horizontal" className="w-fit">
          <Checkbox id={`${id}-invalid`} checked={invalid} onCheckedChange={setInvalid} />
          <FieldLabel htmlFor={`${id}-invalid`}>aria-invalid</FieldLabel>
        </Field>
      </div>
      <div className="grid gap-4 @2xl/page:grid-cols-3">
        <Field data-disabled={disabled || undefined} data-invalid={invalid || undefined}>
          <FieldLabel htmlFor={`${id}-name`}>Input</FieldLabel>
          <Input
            id={`${id}-name`}
            defaultValue={m.site_name()}
            disabled={disabled}
            aria-invalid={invalid}
          />
        </Field>
        <Field data-disabled={disabled || undefined}>
          <FieldTitle>SearchInput</FieldTitle>
          <SearchInput
            ariaLabel={m.plant_search_name()}
            placeholder={m.plant_query_placeholder()}
            value={search}
            onValueChange={setSearch}
            disabled={disabled}
          />
        </Field>
        <Field data-disabled={disabled || undefined} data-invalid={invalid || undefined}>
          <FieldLabel htmlFor={`${id}-rarity`}>Select</FieldLabel>
          <Select items={rarities} defaultValue="0" disabled={disabled}>
            <SelectTrigger id={`${id}-rarity`} aria-invalid={invalid} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {Object.entries(rarities).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      </div>
    </Section>
  );
}

export function Components() {
  return (
    <>
      <Actions />
      <Inputs />
      <Overlays />
    </>
  );
}
