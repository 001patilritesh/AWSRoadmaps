type WallpaperProps = {
  /** "fixed" fills the viewport (sign-in pages); "absolute" fills its positioned parent (a hero). */
  position?: "fixed" | "absolute";
};

/** Rolling hills behind the sign-in pages. Colors are theme tokens, so it has a night mode. */
export function Wallpaper({ position = "fixed" }: WallpaperProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMax slice"
      className={`pointer-events-none ${position} inset-0 -z-10 size-full bg-(--wallpaper-sky)`}
    >
      <defs>
        {[1, 2, 3, 4].map((n) => (
          <linearGradient key={n} id={`hill-${n}`} x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" stopColor={`var(--wallpaper-${n})`} />
            <stop
              offset="1"
              stopColor={`color-mix(in oklab, var(--wallpaper-${n}) 55%, var(--wallpaper-4))`}
            />
          </linearGradient>
        ))}
      </defs>
      <path
        fill="url(#hill-1)"
        d="M0 420C220 300 420 290 640 380S1120 520 1440 270V900H0Z"
        opacity=".75"
      />
      <path fill="url(#hill-2)" d="M0 610C260 640 470 420 760 480S1220 690 1440 480V900H0Z" />
      <path fill="url(#hill-3)" d="M0 640C180 560 420 620 660 700S1180 720 1440 610V900H0Z" />
      <path fill="url(#hill-4)" d="M0 820C300 700 560 760 800 810S1240 830 1440 750V900H0Z" />
    </svg>
  );
}
