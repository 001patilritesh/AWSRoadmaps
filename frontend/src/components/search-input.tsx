"use client";

import { SearchIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const DEBOUNCE_MS = 300;
const MAX_LENGTH = 100;

type SearchInputProps = {
  label: string;
  /** The search in effect. */
  value: string;
  /** Called once the user pauses typing. */
  onSearch: (text: string) => void;
  className?: string;
};

export function SearchInput({ label, value, onSearch, className }: SearchInputProps) {
  const id = useId();
  const [text, setText] = useState(value);

  // Back/forward or "clear filters" changed the search: show it (adjusting state on render).
  const [shownValue, setShownValue] = useState(value);
  if (shownValue !== value) {
    setShownValue(value);
    if (text.trim() !== value) setText(value);
  }

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function change(next: string) {
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (next.trim() !== value) onSearch(next.trim());
    }, DEBOUNCE_MS);
  }

  return (
    <div className={cn("relative min-w-0", className)}>
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        id={id}
        type="search"
        placeholder={label}
        className="pl-8"
        maxLength={MAX_LENGTH}
        value={text}
        onChange={(e) => change(e.target.value)}
      />
    </div>
  );
}
