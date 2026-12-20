import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { SITE } from "@/lib/site";

// The preview card that link unfurls (social sites, chat apps) show for every page.
export const alt = `${SITE.name}: ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BADGES = ["dva-c03.png", "saa-c03.png", "clf-c02.png", "sap-c03.png"];

async function badgeDataUrl(file: string): Promise<string> {
  const bytes = await readFile(path.join(process.cwd(), "public", "cert-badges", file));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

export default async function OpenGraphImage() {
  const badges = await Promise.all(BADGES.map(badgeDataUrl));
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        gap: 48,
        padding: 72,
        background: "linear-gradient(135deg, #fffbeb 0%, #fde68a 55%, #d4a017 100%)",
        color: "#1c1917",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ fontSize: 34, fontWeight: 700, color: "#78350f" }}>{SITE.name}</div>
        <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.05, marginTop: 18 }}>
          Step-by-step roadmaps to every AWS certification
        </div>
        <div style={{ fontSize: 28, marginTop: 24, color: "#44403c" }}>
          Free · Open source · Official exam guides · Hands-on labs
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", width: 380, gap: 20 }}>
        {badges.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img>.
          <img key={src} src={src} width={170} height={170} alt="" />
        ))}
      </div>
    </div>,
    size,
  );
}
