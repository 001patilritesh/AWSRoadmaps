import { describe, expect, it } from "vitest";

import nextConfig from "../next.config";

describe("next.config rewrites", () => {
  it("serves the landing page at / only when no session cookie is present", async () => {
    const rewrites = await nextConfig.rewrites?.();

    expect(rewrites).not.toBeInstanceOf(Array);
    const landing = (rewrites as { beforeFiles: unknown[] }).beforeFiles[0];
    expect(landing).toMatchObject({ source: "/", destination: "/welcome" });
    expect((landing as { missing: unknown[] }).missing).toHaveLength(2);
  });
});
