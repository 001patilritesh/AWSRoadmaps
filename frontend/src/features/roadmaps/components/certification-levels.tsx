import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { CERTIFICATION_LEVELS } from "../levels";

/** The certification levels in order; each becomes a full roadmap in the roadmaps service. */
export function CertificationLevels() {
  return (
    <ol className="grid gap-4 sm:grid-cols-2">
      {CERTIFICATION_LEVELS.map((level, index) => (
        <li key={level.id}>
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-lg">{level.name}</CardTitle>
                <Badge variant="secondary">Step {index + 1}</Badge>
              </div>
              <CardDescription>{level.summary}</CardDescription>
            </CardHeader>
          </Card>
        </li>
      ))}
    </ol>
  );
}
