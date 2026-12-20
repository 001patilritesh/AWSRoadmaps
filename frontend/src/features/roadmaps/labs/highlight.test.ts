import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

import { highlightRange, removeHighlights } from "./highlight";

function setup(html: string) {
  const { document } = new JSDOM(`<div id="root">${html}</div>`).window;
  const root = document.getElementById("root") as HTMLElement;
  return { document, root };
}

function textOf(root: HTMLElement, selector: string): Text {
  return root.querySelector(selector)?.firstChild as Text;
}

describe("highlightRange", () => {
  it("wraps the selected part of one text node", () => {
    const { document, root } = setup("<p>Choose Create VPC now</p>");
    const range = document.createRange();
    range.setStart(textOf(root, "p"), 7);
    range.setEnd(textOf(root, "p"), 17);

    highlightRange(range, root);

    expect(root.innerHTML).toBe("<p>Choose <mark>Create VPC</mark> now</p>");
  });

  it("wraps each block separately across paragraphs", () => {
    const { document, root } = setup("<p>first line</p><p>second line</p>");
    const range = document.createRange();
    range.setStart(textOf(root, "p:first-child"), 6);
    range.setEnd(textOf(root, "p:last-child"), 6);

    const marks = highlightRange(range, root);

    expect(marks).toHaveLength(2);
    expect(root.innerHTML).toBe("<p>first <mark>line</mark></p><p><mark>second</mark> line</p>");
  });

  it("leaves copy buttons and existing highlights alone", () => {
    const { document, root } = setup("<p><mark>done</mark> text</p><button>Copy</button>");
    const range = document.createRange();
    range.selectNodeContents(root);

    highlightRange(range, root);

    expect(root.innerHTML).toBe("<p><mark>done</mark><mark> text</mark></p><button>Copy</button>");
  });
});

describe("removeHighlights", () => {
  it("unwraps the highlights the selection touches and keeps their text", () => {
    const { document, root } = setup("<p>a <mark>b</mark> c</p><p><mark>d</mark></p>");
    const range = document.createRange();
    range.selectNodeContents(root.querySelector("p") as HTMLElement);

    const removed = removeHighlights(range, root);

    expect(removed).toBe(1);
    expect(root.innerHTML).toBe("<p>a b c</p><p><mark>d</mark></p>");
  });
});
