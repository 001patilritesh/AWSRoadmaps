import "server-only";

import { readdirSync } from "node:fs";
import path from "node:path";

const ICONS_DIR = path.join(process.cwd(), "public", "aws-icons");

/**
 * Names (without .svg) of the service icons in public/aws-icons/. Services whose icon is missing
 * get a lettered tile instead, so the browser never asks for a file that isn't there.
 */
export function availableIcons(): string[] {
  try {
    return readdirSync(ICONS_DIR)
      .filter((file) => file.endsWith(".svg"))
      .map((file) => file.slice(0, -".svg".length));
  } catch {
    return []; // no icons folder yet
  }
}
