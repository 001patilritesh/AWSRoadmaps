const PIECES = 48;
const THEME_COLORS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--primary"].map(
  (token) => `var(${token})`,
);

type BurstOptions = {
  /** Where the burst starts, in viewport pixels (default: the middle of the screen). */
  origin?: { x: number; y: number };
  /** How many pieces fly (default 48). */
  pieces?: number;
  /** How far they fly, as a share of a full burst (default 1). */
  reach?: number;
};

/**
 * A short burst of confetti; nothing for users who prefer reduced motion. `colors` are any CSS
 * colors (default: the app theme's chart colors). A small one from a button marks a small win.
 */
export function burstConfetti(
  colors: readonly string[] = THEME_COLORS,
  { origin, pieces = PIECES, reach = 1 }: BurstOptions = {},
): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  layer.ariaHidden = "true";
  layer.className = "pointer-events-none fixed inset-0 z-50 overflow-hidden";
  document.body.append(layer);

  const flights = Array.from({ length: pieces }, (_, i) => {
    const piece = document.createElement("span");
    piece.className = "absolute top-1/2 left-1/2 h-3 w-1.5 rounded-xs";
    if (origin) {
      piece.style.left = `${origin.x}px`;
      piece.style.top = `${origin.y}px`;
    }
    piece.style.backgroundColor = colors[i % colors.length] ?? "currentColor";
    layer.append(piece);

    const angle = Math.random() * 2 * Math.PI;
    const distance = (120 + Math.random() * 240) * reach;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance - 120 * reach;
    const turn = Math.random() * 720 - 360;
    return piece.animate(
      [
        { transform: "translate(0, 0) scale(0.4)", opacity: 1 },
        {
          transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`,
          opacity: 1,
          offset: 0.45,
          easing: "ease-in",
        },
        {
          transform: `translate(${x * 1.2}px, ${y + 420 * reach}px) rotate(${turn * 2}deg)`,
          opacity: 0,
        },
      ],
      { duration: 1500 + Math.random() * 700, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" },
    ).finished;
  });
  void Promise.allSettled(flights).then(() => layer.remove());
}
