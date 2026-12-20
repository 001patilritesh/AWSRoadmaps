/** NodeFilter.SHOW_TEXT, spelled out so this module needs no browser globals (tests use jsdom). */
const SHOW_TEXT = 0x4;

type TextPiece = { node: Text; start: number; end: number };

/**
 * Highlights the text a selection covers inside `root`: each covered piece of each text node is
 * wrapped in its own `<mark>`, so a selection across paragraphs, list items or table cells never
 * moves blocks around. Text already highlighted, and the copy buttons, are left alone.
 */
export function highlightRange(range: Range, root: Node): HTMLElement[] {
  const doc = root.ownerDocument ?? (root as Document);
  // Collect first: splitting text nodes while walking would skip or repeat some.
  const pieces = textPieces(range, root, doc);
  return pieces.reverse().map(({ node, start, end }) => {
    if (end < node.length) node.splitText(end);
    const target = start > 0 ? node.splitText(start) : node;
    const mark = doc.createElement("mark");
    target.replaceWith(mark);
    mark.append(target);
    return mark;
  });
}

/** Removes every highlight the selection touches inside `root`, keeping its text. */
export function removeHighlights(range: Range, root: Element): number {
  const marks = [...root.querySelectorAll("mark")].filter((mark) => range.intersectsNode(mark));
  for (const mark of marks) {
    mark.replaceWith(...mark.childNodes);
  }
  root.normalize();
  return marks.length;
}

function textPieces(range: Range, root: Node, doc: Document): TextPiece[] {
  const walker = doc.createTreeWalker(root, SHOW_TEXT);
  const pieces: TextPiece[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text;
    if (!range.intersectsNode(text) || isExcluded(text)) continue;
    const start = text === range.startContainer ? range.startOffset : 0;
    const end = text === range.endContainer ? range.endOffset : text.length;
    if (text.data.slice(start, end).trim() !== "") {
      pieces.push({ node: text, start, end });
    }
  }
  return pieces;
}

function isExcluded(text: Text): boolean {
  return text.parentElement?.closest("mark, button") != null;
}
