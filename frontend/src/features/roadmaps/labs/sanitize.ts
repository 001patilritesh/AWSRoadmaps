import DOMPurify, { type DOMPurify as Purifier } from "dompurify";

/**
 * What a saved lab may contain: the guide's own markup (HTML and the icons' SVG), the user's
 * highlights (`<mark>`) and their images as data URLs. No scripts, event handlers, styles or forms,
 * so a pasted or tampered copy can never run code when it is shown again.
 */
const CONFIG = {
  USE_PROFILES: { html: true, svg: true },
  FORBID_TAGS: ["style", "form", "input", "textarea", "select", "iframe", "object", "embed"],
  FORBID_ATTR: ["style"],
  // Keep the copy buttons out of the editable text, and the diagram link opening a new tab.
  ADD_ATTR: ["contenteditable", "target"],
  // DOMPurify checks every attribute value against this, not only links: values without a scheme
  // (icon paths, "0 0 24 24", "/labs/x.png", "#id") pass; the only schemes are http(s) and image
  // data URLs, and protocol-relative "//host" links are refused.
  ALLOWED_URI_REGEXP:
    /^(?!\/\/)(?:https?:|data:image\/(?:png|jpeg|webp|gif);base64,|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
};

/** Cleans lab HTML before it is shown or saved. Pass a purifier bound to a window in tests. */
export function sanitizeLabHtml(html: string, purifier: Purifier = DOMPurify): string {
  return purifier.sanitize(html, CONFIG);
}
