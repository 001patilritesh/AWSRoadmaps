"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { type ParamChanges, parsePage, parseSize, toApiQuery, withChanges } from "./pagination";

/**
 * A list's filters, page and size, kept in the URL: lists are linkable and the back button works.
 * Components using it need a `<Suspense>` boundary above them.
 */
export function useListParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  return {
    params,
    page: parsePage(params),
    size: parseSize(params),
    /** The same choices, ready for the API. */
    apiQuery: toApiQuery(params),
    setParams: (changes: ParamChanges) => {
      const query = withChanges(params, changes).toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
  };
}
