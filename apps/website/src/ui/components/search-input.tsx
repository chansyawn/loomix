import { m } from "@/paraglide/messages.js";
import { useSearchDraft } from "../hooks/use-search-draft";
import { SearchIcon, XIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "./input-group";

export function SearchInput({
  className,
  ariaLabel,
  placeholder,
  value,
  onValueChange,
  disabled = false,
}: {
  className?: string;
  ariaLabel: string;
  placeholder: string;
  value: string;
  onValueChange?: (value: string, replace: boolean) => void;
  disabled?: boolean;
}) {
  const {
    value: draft,
    clear,
    onValueChange: change,
    ...composition
  } = useSearchDraft(value, onValueChange);
  return (
    <InputGroup className={className}>
      <InputGroupInput
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={draft}
        onChange={(event) => change(event.currentTarget.value)}
        {...composition}
        disabled={disabled}
      />
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      {draft && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label={m.clear_search()}
            size="icon-xs"
            onClick={clear}
            disabled={disabled}
          >
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
