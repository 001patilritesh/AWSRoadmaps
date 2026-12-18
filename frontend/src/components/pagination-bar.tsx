"use client";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from "lucide-react";

import { useEffect, useId } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { PAGE_SIZES, pageCount, type PageSize, rangeLabel } from "@/lib/pagination";

/** Range, page size and page controls below a list. Render it only when the list has entries. */
type PaginationBarProps = {
  page: number;
  size: PageSize;
  total: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: PageSize) => void;
};

export function PaginationBar({
  page: requestedPage,
  size,
  total,
  onPageChange,
  onSizeChange,
}: PaginationBarProps) {
  const sizeId = useId();
  const pages = pageCount(total, size);
  const page = Math.min(requestedPage, pages);

  // The list got shorter, or the link is old: land on the last page that exists.
  useEffect(() => {
    if (requestedPage > pages) onPageChange(pages);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the callback is new on every render
  }, [requestedPage, pages]);

  const canGoBack = page > 1;
  const canGoForward = page < pages;

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {rangeLabel(page, size, total)}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Label htmlFor={sizeId} className="text-sm font-normal text-muted-foreground">
            Rows per page
          </Label>
          <Select
            value={String(size)}
            onValueChange={(v) => v && onSizeChange(Number(v) as PageSize)}
          >
            <SelectTrigger id={sizeId} className="w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((s) => (
                <SelectItem key={s} value={String(s)}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <span className="text-sm tabular-nums">
          Page {page} of {pages}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            aria-label="First page"
            disabled={!canGoBack}
            onClick={() => onPageChange(1)}
          >
            <ChevronsLeftIcon />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous page"
            disabled={!canGoBack}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next page"
            disabled={!canGoForward}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRightIcon />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Last page"
            disabled={!canGoForward}
            onClick={() => onPageChange(pages)}
          >
            <ChevronsRightIcon />
          </Button>
        </div>
      </div>
    </nav>
  );
}
