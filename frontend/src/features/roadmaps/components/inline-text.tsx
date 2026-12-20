import { parseInline } from "../labs/inline";

type InlineTextProps = { text: string };

/** Lab text with its `**bold**` console labels and `` `code` `` values. */
export function InlineText({ text }: InlineTextProps) {
  return parseInline(text).map((segment, i) => {
    if (segment.kind === "bold") {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {segment.text}
        </strong>
      );
    }
    if (segment.kind === "code") {
      return (
        <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] break-words">
          {segment.text}
        </code>
      );
    }
    return <span key={i}>{segment.text}</span>;
  });
}
