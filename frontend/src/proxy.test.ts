import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { ACCESS_COOKIE } from "@/lib/auth/cookie-names";

import { proxy } from "./proxy";

const ORIGIN = "http://localhost:3100";

function visit(path: string, { signedIn = false } = {}): Response {
  const headers = new Headers(signedIn ? { cookie: `${ACCESS_COOKIE}=token` } : {});
  return proxy(new NextRequest(`${ORIGIN}${path}`, { headers }));
}

describe("proxy page guard", () => {
  it("lets signed-out visitors through at /, where next.config.ts serves the landing page", () => {
    const response = visit("/");

    // No rewrite here: behind an HTTPS proxy it would be fetched as an external URL.
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("location")).toBeNull();
  });

  it("serves Home at / to signed-in users", () => {
    const response = visit("/", { signedIn: true });

    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("location")).toBeNull();
  });

  it.each(["/welcome", "/robots.txt", "/sitemap.xml", "/opengraph-image", "/login"])(
    "lets signed-out visitors read %s",
    (path) => {
      expect(visit(path).headers.get("location")).toBeNull();
    },
  );

  it("still sends signed-out visitors from private pages to /login", () => {
    const location = visit("/roadmaps/dva-c03").headers.get("location");

    expect(location).toBe(`${ORIGIN}/login?next=%2Froadmaps%2Fdva-c03`);
  });
});
