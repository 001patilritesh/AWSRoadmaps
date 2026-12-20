import type { Lab } from "../labs/schema";

type LabArchitectureProps = { architecture: Lab["architecture"] };

/**
 * The lab's architecture: the diagram drawn with the official AWS icons
 * (scripts/draw_lab_diagram.py), then its numbered hops as text.
 */
export function LabArchitecture({ architecture }: LabArchitectureProps) {
  const labels = new Map(architecture.nodes.map((node) => [node.id, node.label]));

  return (
    <div className="space-y-3">
      {architecture.image && (
        <a
          href={architecture.image.src}
          target="_blank"
          rel="noreferrer"
          className="block overflow-hidden rounded-lg border bg-white"
          title="Open the diagram full size"
        >
          {/* A plain img: the guide becomes an editable HTML copy, where next/image can't run. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={architecture.image.src} alt={architecture.image.alt} className="w-full" />
        </a>
      )}
      <ol className="list-decimal space-y-1 pl-5 text-xs">
        {architecture.flow.map((hop, i) => (
          <li
            key={`${hop.from}-${hop.to}-${i}`}
            className={hop.kind === "failure" ? "text-destructive" : undefined}
          >
            <span className="font-medium">{labels.get(hop.from)}</span> →{" "}
            <span className="font-medium">{labels.get(hop.to)}</span>: {hop.label}
            {hop.kind === "logs" && <span className="text-muted-foreground"> (logging)</span>}
            {hop.kind === "failure" && " (failure path)"}
          </li>
        ))}
      </ol>
    </div>
  );
}
