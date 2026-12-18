const PIECES = 48;
const COLORS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--primary"];

/** A short burst from the middle of the screen; nothing for users who prefer reduced motion. */
export function burstConfetti(): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  layer.ariaHidden = "true";
  layer.className = "pointer-events-none fixed inset-0 z-50 overflow-hidden";
  document.body.append(layer);

  const flights = Array.from({ length: PIECES }, (_, i) => {
    const piece = document.createElement("span");
    piece.className = "absolute top-1/2 left-1/2 h-3 w-1.5 rounded-xs";
    piece.style.backgroundColor = `var(${COLORS[i % COLORS.length]})`;
    layer.append(piece);

    const angle = Math.random() * 2 * Math.PI;
    const distance = 120 + Math.random() * 240;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance - 120;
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
        { transform: `translate(${x * 1.2}px, ${y + 420}px) rotate(${turn * 2}deg)`, opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 700, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" },
    ).finished;
  });
  void Promise.allSettled(flights).then(() => layer.remove());
}
