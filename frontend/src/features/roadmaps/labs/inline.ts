/** A run of lab text: plain, **bold** (console labels) or `code` (values to type). */
export type InlineSegment = { kind: "text" | "bold" | "code"; text: string };

const MARK = /\*\*([^*]+)\*\*|`([^`]+)`/g;

/**
 * Splits lab text on its two inline marks, `**bold**` and `` `code` ``. Anything else, including an
 * unclosed mark, stays plain text, so a typo never hides words.
 */
export function parseInline(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(MARK)) {
    if (match.index > last) {
      segments.push({ kind: "text", text: text.slice(last, match.index) });
    }
    const [, bold, code] = match;
    segments.push(bold !== undefined ? { kind: "bold", text: bold } : { kind: "code", text: code });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    segments.push({ kind: "text", text: text.slice(last) });
  }
  return segments;
}
