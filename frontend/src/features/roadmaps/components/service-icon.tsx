import Image from "next/image";

type ServiceIconProps = {
  icon: string;
  /** Whether public/aws-icons/<icon>.svg exists (see icons.server.ts). */
  hasIcon: boolean;
  name: string;
  color: string;
  size?: number;
};

/**
 * The service's AWS icon from public/aws-icons/<icon>.svg. Until that file exists, a tile in
 * the category's color with the service's initials stands in, so a roadmap works without icons.
 */
export function ServiceIcon({ icon, hasIcon, name, color, size = 40 }: ServiceIconProps) {
  if (!hasIcon) {
    return (
      <span
        aria-hidden
        className="flex shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-inner"
        style={{
          width: size,
          height: size,
          backgroundImage: `linear-gradient(135deg, ${color}, color-mix(in oklab, ${color} 60%, black))`,
        }}
      >
        {initials(name)}
      </span>
    );
  }
  return (
    <Image
      src={`/aws-icons/${icon}.svg`}
      alt=""
      width={size}
      height={size}
      unoptimized
      className="shrink-0 rounded-lg"
    />
  );
}

/** "Amazon DynamoDB" → "DY", "AWS Step Functions" → "SF": the words after the vendor name. */
export function initials(name: string): string {
  const words = name
    .replace(/^(Amazon|AWS)\s+/, "")
    .split(/[\s-]+/)
    .filter(Boolean);
  const letters =
    words.length > 1 ? words.slice(0, 2).map((w) => w[0]) : [...(words[0] ?? "?")].slice(0, 2);
  return letters.join("").toUpperCase();
}
