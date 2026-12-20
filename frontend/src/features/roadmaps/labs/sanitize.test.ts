import createDOMPurify from "dompurify";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

import { sanitizeLabHtml } from "./sanitize";

const purifier = createDOMPurify(new JSDOM("").window);

function clean(html: string): string {
  return sanitizeLabHtml(html, purifier);
}

describe("sanitizeLabHtml", () => {
  it("keeps the guide's markup, highlights and copy buttons", () => {
    const html =
      '<h4 class="font-semibold">Task</h4><p>Choose <mark>Create VPC</mark></p>' +
      '<button type="button" data-lab-copy="">Copy</button>';

    expect(clean(html)).toBe(html);
  });

  it("keeps the icons' SVG drawing", () => {
    const html =
      '<svg viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path d="M21.42 10.9a1 1 0 0 0-.02-1.84"></path></svg>';

    expect(clean(html)).toBe(html);
  });

  it("keeps an image added as a data URL", () => {
    const html = '<img src="data:image/webp;base64,AAAA" alt="Mine">';

    expect(clean(html)).toBe(html);
  });

  it("removes scripts and event handlers", () => {
    const html =
      '<p onclick="steal()">x</p><script>steal()</script><img src="x" onerror="steal()">';

    expect(clean(html)).not.toMatch(/steal|script|onerror|onclick/);
  });

  it("removes javascript links, inline styles and protocol-relative sources", () => {
    const html =
      '<a href="javascript:steal()">a</a><p style="position:fixed">b</p><img src="//evil.test/x.png">';

    expect(clean(html)).not.toMatch(/javascript|style|evil/);
  });

  it("removes forms", () => {
    expect(clean('<form action="/x"><input name="password"></form>')).toBe("");
  });
});
