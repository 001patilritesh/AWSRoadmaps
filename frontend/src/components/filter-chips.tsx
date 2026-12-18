import { Button } from "@/components/ui/button";

type FilterChipsProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string; count?: number }[];
  /** Nothing chosen = no filter. */
  selected: readonly string[];
  onChange: (selected: T[]) => void;
};

/** Toggles of which any number can be on. */
export function FilterChips<T extends string>({
  label,
  options,
  selected,
  onChange,
}: FilterChipsProps<T>) {
  function toggle(value: T) {
    onChange(
      options
        .map((option) => option.value)
        .filter((each) => selected.includes(each) !== (each === value)),
    );
  }

  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(({ value, label: name, count }) => {
        const isOn = selected.includes(value);
        return (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={isOn ? "secondary" : "outline"}
            aria-pressed={isOn}
            onClick={() => toggle(value)}
          >
            {name}
            {count !== undefined && (
              <span className="text-muted-foreground tabular-nums">{count.toLocaleString()}</span>
            )}
          </Button>
        );
      })}
    </div>
  );
}
