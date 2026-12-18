/** Pure helpers for paged lists whose page and size live in the URL (`?page=&size=`). */

export const PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 25;

export type PageSize = (typeof PAGE_SIZES)[number];

/** One page of a list, as the backend returns it. */
export type Page<T> = {
  items: T[];
  total: number;
  limit: number;
  offset: number;
};

/** Null removes the parameter. */
export type ParamChanges = Record<string, string | number | readonly string[] | null>;

/** Reads the 1-based page; anything invalid is the first one. */
export function parsePage(params: URLSearchParams): number {
  const page = Number(params.get("page"));
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

export function parseSize(params: URLSearchParams): PageSize {
  const size = Number(params.get("size"));
  return PAGE_SIZES.find((known) => known === size) ?? DEFAULT_PAGE_SIZE;
}

/** Applies changes to the URL's parameters. Any change but a page turn goes back to page 1. */
export function withChanges(current: URLSearchParams, changes: ParamChanges): URLSearchParams {
  const params = new URLSearchParams(current);
  params.delete("page");
  for (const [name, value] of Object.entries(changes)) {
    params.delete(name);
    if (value === null || value === "") continue;
    for (const each of Array.isArray(value) ? value : [value]) params.append(name, String(each));
  }
  // Defaults are left out to keep URLs short.
  if (params.get("page") === "1") params.delete("page");
  if (params.get("size") === String(DEFAULT_PAGE_SIZE)) params.delete("size");
  return params;
}

/** The list's URL parameters as the API expects them: `page` and `size` become a range. */
export function toApiQuery(params: URLSearchParams): string {
  const query = new URLSearchParams(params);
  const size = parseSize(params);
  query.delete("page");
  query.delete("size");
  query.set("limit", String(size));
  query.set("offset", String((parsePage(params) - 1) * size));
  return query.toString();
}

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}

/** "Showing 26–50 of 1,000" */
export function rangeLabel(page: number, size: number, total: number): string {
  if (total === 0) return "No results";
  const first = (page - 1) * size + 1;
  const last = Math.min(page * size, total);
  const fmt = new Intl.NumberFormat("en-US");
  return `Showing ${fmt.format(first)}–${fmt.format(last)} of ${fmt.format(total)}`;
}
