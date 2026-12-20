"use client";

import Image from "next/image";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { burstConfetti } from "@/lib/confetti";

import type { Roadmap } from "../schema";

type CompletionCelebrationProps = {
  roadmap: Roadmap;
  open: boolean;
  onClose: () => void;
};

/** The big moment: every service of the roadmap explored. Confetti in the badge's colors. */
export function CompletionCelebration({ roadmap, open, onClose }: CompletionCelebrationProps) {
  useEffect(() => {
    if (open) burstConfetti(celebrationColors(roadmap));
  }, [open, roadmap]);

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="overflow-hidden text-center sm:max-w-md">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-24 h-64 bg-[radial-gradient(closest-side,var(--celebration),transparent)] opacity-40"
          style={{ ["--celebration" as string]: roadmap.theme.accent }}
        />
        <Image
          src={`/cert-badges/${roadmap.badge}`}
          alt={`${roadmap.name} badge`}
          width={144}
          height={144}
          unoptimized
          className="relative mx-auto drop-shadow-xl motion-safe:animate-pop"
        />
        <DialogTitle className="text-2xl">Roadmap complete!</DialogTitle>
        <DialogDescription className="text-base">
          You explored every service on the {roadmap.code} roadmap. Time to book the exam.
        </DialogDescription>
        <DialogFooter className="sm:justify-center">
          <a
            href={roadmap.examGuideUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center justify-center rounded-full px-4 text-sm font-medium text-primary hover:underline"
          >
            Official exam page
          </a>
          <Button onClick={onClose}>Keep going</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The badge's own colors, plus white and AWS orange, so the confetti matches the badge. */
export function celebrationColors(roadmap: Roadmap): string[] {
  return [roadmap.theme.color, roadmap.theme.accent, "#FFFFFF", "#FF9900"];
}
