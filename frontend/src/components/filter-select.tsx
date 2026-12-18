"use client";

import { useId } from "react";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** Stands for "no filter" inside the control, which needs a value for every item. */
const ANY = "__any__";

type FilterSelectProps = {
  label: string;
  value: string | null;
  items: readonly { value: string; label: string }[];
  onChange: (value: string | null) => void;
  /** Adds a first choice that removes the filter, e.g. "Any tag". */
  anyLabel?: string;
  className?: string;
};

/** A labelled single choice for list filters and sort orders. */
export function FilterSelect({
  label,
  value,
  items,
  onChange,
  anyLabel,
  className,
}: FilterSelectProps) {
  const id = useId();
  const choices = anyLabel ? [{ value: ANY, label: anyLabel }, ...items] : items;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      <Select
        items={[...choices]}
        value={value ?? (anyLabel ? ANY : null)}
        onValueChange={(next) => next && onChange(next === ANY ? null : next)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {choices.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
