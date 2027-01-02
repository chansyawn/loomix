import { CheckIcon, LayoutGridIcon, SlidersHorizontalIcon, TableIcon } from "lucide-react";
import { useId, useState } from "react";
import { TagLink } from "@/features/entry-relations/links";
import { RarityDot, rarityNames } from "@/features/omnidex/display/rarity";
import { purchaseSourceKinds, sourceNames } from "@/features/shops/quotes";
import { m } from "@/paraglide/messages.js";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent } from "@/ui/components/card";
import type { ControlSize } from "@/ui/components/control";
import { CheckboxField } from "@/ui/components/checkbox";
import {
  Field,
  FieldChoice,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@/ui/components/radio-group";
import { SearchInput } from "@/features/name-search/search-input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { LinkExamples, Overlays } from "./overlays";
import { OverflowExamples } from "./overflow";
import { ScrollExamples } from "./scroll";
import { DesignSections } from "./section";

const variants = ["default", "primary", "destructive"] as const;
const inputNames = "Input · SearchInput · Select";

function Actions({ size, disabled }: { size: ControlSize; disabled: boolean }) {
  const [layout, setLayout] = useState("grid");
  const [preview, setPreview] = useState<(typeof variants)[number]>("default");
  return (
    <>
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
    </>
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
  const inputExamples = [
    ["default", m.site_name()],
    ["code", "A8WK29IM"],
    ["tabular", "190234567"],
  ] as const;
  const rarities = Object.fromEntries(rarityNames.map((name, index) => [String(index), name()]));
  return (
    <div className="grid grid-cols-1 gap-4 @2xl/page:grid-cols-3">
      {inputExamples.map(([variant, value]) => (
        <Field
          key={variant}
          data-disabled={disabled || undefined}
          data-invalid={invalid || undefined}
        >
          <FieldLabel htmlFor={`${id}-${variant}`}>Input · {variant}</FieldLabel>
          <Input
            size={size}
            variant={variant}
            id={`${id}-${variant}`}
            defaultValue={value}
            readOnly={variant !== "default"}
            disabled={disabled}
            aria-invalid={invalid}
          />
        </Field>
      ))}
      <Field data-disabled={disabled || undefined} data-invalid={invalid || undefined}>
        <FieldTitle>SearchInput</FieldTitle>
        <SearchInput
          size={size}
          invalid={invalid}
          ariaLabel={m.plant_search_name()}
          placeholder={m.list_search_placeholder()}
          value={search}
          onValueChange={setSearch}
          disabled={disabled}
        />
      </Field>
      <Field data-disabled={disabled || undefined} data-invalid={invalid || undefined}>
        <FieldLabel htmlFor={`${id}-rarity`}>Select</FieldLabel>
        <Select items={rarities} defaultValue="0" disabled={disabled}>
          <SelectTrigger size={size} id={`${id}-rarity`} aria-invalid={invalid} className="w-full">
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
  );
}

function Choices({ disabled, invalid }: { disabled: boolean; invalid: boolean }) {
  const [selected, setSelected] = useState([0]);
  const all = selected.length === rarityNames.length;
  return (
    <Accordion multiple defaultValue={["rarity", "source"]} className="max-w-md">
      <AccordionItem value="rarity">
        <AccordionTrigger>
          <AccordionTitle>{m.rarity()}</AccordionTitle>
        </AccordionTrigger>
        <AccordionContent>
          <FieldSet>
            <FieldLegend className="sr-only">{m.rarity()}</FieldLegend>
            <FieldGroup data-slot="checkbox-group" className="grid grid-cols-2">
              <CheckboxField
                checked={all}
                indeterminate={!all && selected.length > 0}
                disabled={disabled}
                aria-invalid={invalid}
                onCheckedChange={(checked) =>
                  setSelected(checked ? rarityNames.map((_, index) => index) : [])
                }
              >
                {m.scope_all()}
              </CheckboxField>
              {rarityNames.map((name, index) => (
                <CheckboxField
                  key={index}
                  checked={selected.includes(index)}
                  disabled={disabled}
                  aria-invalid={invalid}
                  onCheckedChange={(checked) =>
                    setSelected(
                      checked ? [...selected, index] : selected.filter((value) => value !== index),
                    )
                  }
                >
                  <RarityDot rarity={index} />
                  {name()}
                </CheckboxField>
              ))}
            </FieldGroup>
          </FieldSet>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="source">
        <AccordionTrigger>
          <AccordionTitle>{m.purchase_source()}</AccordionTitle>
        </AccordionTrigger>
        <AccordionContent keepMounted>
          <RadioGroup
            aria-label={m.purchase_source()}
            defaultValue="dailyRefresh"
            disabled={disabled}
            className="-mx-2 grid-cols-2"
          >
            {purchaseSourceKinds.map((kind) => (
              <FieldChoice
                key={kind}
                disabled={disabled}
                control={<RadioGroupItem value={kind} aria-invalid={invalid} />}
              >
                {sourceNames[kind]()}
              </FieldChoice>
            ))}
          </RadioGroup>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="scope">
        <AccordionTrigger>
          <AccordionTitle>{m.search_scope()}</AccordionTitle>
        </AccordionTrigger>
        <AccordionContent keepMounted>
          <FieldGroup data-slot="checkbox-group" className="grid grid-cols-2">
            <CheckboxField defaultChecked disabled={disabled} aria-invalid={invalid}>
              {m.search_item()}
            </CheckboxField>
            <CheckboxField disabled={disabled} aria-invalid={invalid}>
              {m.search_series()}
            </CheckboxField>
          </FieldGroup>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export function Components() {
  const [size, setSize] = useState<ControlSize>("default");
  const [disabled, setDisabled] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const inputs = <Inputs size={size} disabled={disabled} invalid={invalid} />;
  return (
    <div className="flex min-w-0 flex-col gap-6">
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
        <CheckboxField className="w-fit" checked={disabled} onCheckedChange={setDisabled}>
          disabled
        </CheckboxField>
        <CheckboxField className="w-fit" checked={invalid} onCheckedChange={setInvalid}>
          aria-invalid
        </CheckboxField>
      </div>
      <DesignSections
        sections={[
          {
            id: "actions",
            title: "Button · ToggleGroup",
            content: <Actions size={size} disabled={disabled} />,
          },
          {
            id: "inputs",
            title: inputNames,
            content: (
              <>
                {inputs}
                <Card>
                  <CardContent>{inputs}</CardContent>
                </Card>
              </>
            ),
          },
          {
            id: "choices",
            title: "Accordion · Checkbox · RadioGroup",
            content: <Choices disabled={disabled} invalid={invalid} />,
          },
          {
            id: "badges",
            title: "Badge",
            content: (
              <ul className="flex flex-wrap items-center gap-3">
                <li>
                  <TagLink name="default" />
                </li>
                <li>
                  <Badge variant="primary">primary</Badge>
                </li>
                <li>
                  <TagLink name={m.nav_plants()} destination={{ to: "/plants" }} />
                </li>
              </ul>
            ),
          },
          {
            id: "links",
            title: "EntryLink · GuideDialog · ReferenceBadge · HintTooltip",
            content: <LinkExamples />,
          },
          {
            id: "overlays",
            title: "Dialog · Sheet · Popover · DropdownMenu · Tooltip",
            content: <Overlays description={inputNames}>{inputs}</Overlays>,
          },
          {
            id: "scroll",
            title: "ScrollStrip · ScrollableMenu · ScrollButton · ZoomControls",
            content: <ScrollExamples />,
          },
          {
            id: "overflow",
            title: "OverflowText · OverflowList · Card",
            content: <OverflowExamples />,
          },
        ]}
      />
    </div>
  );
}
