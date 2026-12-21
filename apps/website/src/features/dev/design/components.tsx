import { CheckIcon, LayoutGridIcon, SlidersHorizontalIcon, TableIcon } from "lucide-react";
import { useId, useState } from "react";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import type { ControlSize } from "@/ui/components/control";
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

const variants = ["default", "primary", "destructive"] as const;

function Actions({ size, disabled }: { size: ControlSize; disabled: boolean }) {
  const [layout, setLayout] = useState("grid");
  const [preview, setPreview] = useState<(typeof variants)[number]>("default");
  return (
    <Section title="Button · ToggleGroup">
      <div className="flex flex-wrap items-center gap-4">
        <ToggleGroup
          iconOnly
          size={size}
          aria-label={m.view_layout({ title: m.design_components() })}
          value={[layout]}
          disabled={disabled}
          onValueChange={([value]) => {
            if (value) setLayout(value);
          }}
        >
          <ToggleGroupItem value="grid" aria-label={m.card_view()}>
            <LayoutGridIcon />
          </ToggleGroupItem>
          <ToggleGroupItem value="table" aria-label={m.list_view()}>
            <TableIcon />
          </ToggleGroupItem>
        </ToggleGroup>
        <Button variant={preview} size={size} disabled>
          <SlidersHorizontalIcon data-icon="inline-start" />
          {m.filter()}
        </Button>
        <Button
          variant={preview}
          size={size}
          iconOnly
          disabled
          aria-label={`${m.filter()} · iconOnly`}
        >
          <SlidersHorizontalIcon />
        </Button>
        <code className="text-xs text-muted-foreground">disabled</code>
      </div>
      <div className={layout === "grid" ? "flex flex-wrap gap-4" : "flex flex-col gap-2"}>
        {variants.map((variant) => (
          <div className="flex items-center gap-2" key={variant}>
            <Button
              variant={variant}
              size={size}
              disabled={disabled}
              onClick={() => setPreview(variant)}
            >
              {preview === variant ? (
                <CheckIcon data-icon="inline-start" />
              ) : (
                <SlidersHorizontalIcon data-icon="inline-start" />
              )}
              {variant}
            </Button>
            <Button
              variant={variant}
              size={size}
              iconOnly
              aria-label={`${variant} · iconOnly`}
              disabled={disabled}
              onClick={() => setPreview(variant)}
            >
              <SlidersHorizontalIcon />
            </Button>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Inputs({
  size,
  disabled,
  invalid,
}: {
  size: ControlSize;
  disabled: boolean;
  invalid: boolean;
}) {
  const id = useId();
  const [search, setSearch] = useState("");
  const rarities = Object.fromEntries(rarityNames.map((name, index) => [String(index), name()]));
  return (
    <Section title="Input · SearchInput · Select">
      <div className="grid gap-4 @2xl/page:grid-cols-3">
        <Field data-disabled={disabled || undefined} data-invalid={invalid || undefined}>
          <FieldLabel htmlFor={`${id}-name`}>Input</FieldLabel>
          <Input
            size={size}
            id={`${id}-name`}
            defaultValue={m.site_name()}
            disabled={disabled}
            aria-invalid={invalid}
          />
        </Field>
        <Field data-disabled={disabled || undefined} data-invalid={invalid || undefined}>
          <FieldTitle>SearchInput</FieldTitle>
          <SearchInput
            size={size}
            invalid={invalid}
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
            <SelectTrigger
              size={size}
              id={`${id}-rarity`}
              aria-invalid={invalid}
              className="w-full"
            >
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
  const id = useId();
  const [size, setSize] = useState<ControlSize>("default");
  const [disabled, setDisabled] = useState(false);
  const [invalid, setInvalid] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <ToggleGroup
          aria-label={m.size()}
          value={[size]}
          onValueChange={([value]) => {
            if (value === "default" || value === "sm") setSize(value);
          }}
        >
          <ToggleGroupItem value="default">default</ToggleGroupItem>
          <ToggleGroupItem value="sm">sm</ToggleGroupItem>
        </ToggleGroup>
        <Field orientation="horizontal" className="w-fit">
          <Checkbox id={`${id}-disabled`} checked={disabled} onCheckedChange={setDisabled} />
          <FieldLabel htmlFor={`${id}-disabled`}>disabled</FieldLabel>
        </Field>
        <Field orientation="horizontal" className="w-fit">
          <Checkbox id={`${id}-invalid`} checked={invalid} onCheckedChange={setInvalid} />
          <FieldLabel htmlFor={`${id}-invalid`}>aria-invalid</FieldLabel>
        </Field>
      </div>
      <Actions size={size} disabled={disabled} />
      <Inputs size={size} disabled={disabled} invalid={invalid} />
      <Section title="Badge">
        <div className="flex flex-wrap items-center gap-3">
          {(["default", "secondary", "outline", "ghost", "destructive", "link"] as const).map(
            (variant) => (
              <Badge key={variant} variant={variant}>
                {variant}
              </Badge>
            ),
          )}
        </div>
      </Section>
      <Overlays />
    </>
  );
}
