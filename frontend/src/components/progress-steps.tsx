"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export const STEPS = [
  { key: "home", label: "Start", href: "/" },
  { key: "upload", label: "Upload", href: "/upload" },
  { key: "chat", label: "Assistant", href: "/chat" },
  { key: "review", label: "Review", href: "/review" },
  { key: "generate", label: "Generate", href: "/generate" },
] as const;

export type StepKey = (typeof STEPS)[number]["key"];

/**
 * Progress bar + numbered step indicator shown on every workflow page.
 */
export function ProgressSteps({ current }: { current: StepKey }) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);
  const percent = (currentIndex / (STEPS.length - 1)) * 100;

  return (
    <div className="mb-8 space-y-4">
      <Progress value={percent} />
      <ol className="grid grid-cols-5 gap-2">
        {STEPS.map((step, i) => {
          const done = i < currentIndex;
          const active = i === currentIndex;
          return (
            <li key={step.key} className="flex flex-col items-center text-center">
              <Link
                href={step.href}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors",
                  done && "border-primary bg-primary text-primary-foreground",
                  active && "border-primary bg-accent text-primary",
                  !done && !active && "border-border bg-white text-muted-foreground"
                )}
                aria-current={active ? "step" : undefined}
              >
                {done ? <Check className="h-4 w-4" /> : i + 1}
              </Link>
              <span
                className={cn(
                  "mt-1.5 text-xs",
                  active ? "font-semibold text-primary" : "text-muted-foreground"
                )}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
