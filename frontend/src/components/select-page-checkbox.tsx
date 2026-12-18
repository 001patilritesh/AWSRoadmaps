import { Checkbox } from "@/components/ui/checkbox";

type SelectPageCheckboxProps = {
  /** The rows shown. */
  ids: readonly string[];
  selected: ReadonlySet<string>;
  onToggle: (ids: readonly string[], isOn: boolean) => void;
};

/** In a table's header: ticks or unticks every row on this page. */
export function SelectPageCheckbox({ ids, selected, onToggle }: SelectPageCheckboxProps) {
  const count = ids.filter((id) => selected.has(id)).length;
  const isAll = ids.length > 0 && count === ids.length;
  return (
    <Checkbox
      aria-label="Select every row on this page"
      checked={isAll}
      indeterminate={count > 0 && !isAll}
      onCheckedChange={(isOn) => onToggle(ids, isOn)}
    />
  );
}
