"use client";

import { Check, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ChecklistItem } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Document checklist card: ✔ / ✖ status for Aadhaar, Driving Licence,
 * Passport Photo.
 */
export function DocumentChecklist({ items }: { items: ChecklistItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Document Checklist</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between rounded-lg border bg-secondary/40 px-3 py-2"
          >
            <span className="text-sm font-medium">{item.label}</span>
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-white",
                item.done ? "bg-emerald-500" : "bg-slate-300"
              )}
              aria-label={item.done ? "provided" : "missing"}
            >
              {item.done ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
