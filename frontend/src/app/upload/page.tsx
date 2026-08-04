"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  IdCard,
  Loader2,
  ScanLine,
  Upload as UploadIcon,
  UserSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProgressSteps } from "@/components/progress-steps";
import { DocumentChecklist } from "@/components/document-checklist";
import { useApplication } from "@/hooks/use-application";
import { api, ApiError } from "@/lib/api";
import type { ChecklistItem, DocType, OcrResult } from "@/lib/types";

interface UploadCardConfig {
  type: DocType;
  title: string;
  desc: string;
  icon: typeof IdCard;
}

const UPLOADS: UploadCardConfig[] = [
  {
    type: "dl",
    title: "Driving Licence",
    desc: "We'll read your name, DOB, address and DL number.",
    icon: IdCard,
  },
  {
    type: "aadhaar",
    title: "Aadhaar",
    desc: "We'll read your name, address and Aadhaar number.",
    icon: UserSquare,
  },
  {
    type: "photo",
    title: "Passport Photo",
    desc: "Attach a recent passport-size photo (no OCR).",
    icon: UploadIcon,
  },
];

export default function UploadPage() {
  const router = useRouter();
  const { appId, start, refresh } = useApplication();
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [results, setResults] = useState<Record<string, OcrResult>>({});
  const [busyType, setBusyType] = useState<DocType | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Ensure there is an application to attach uploads to.
  useEffect(() => {
    if (appId === null) {
      // useApplication finished loading with no id → create one.
      const stored = window.localStorage.getItem("rto_application_id");
      if (!stored) start();
    }
  }, [appId, start]);

  async function loadChecklist(id: number) {
    const res = await api.checklist(id);
    setChecklist(res.items);
  }

  useEffect(() => {
    if (appId) loadChecklist(appId);
  }, [appId]);

  async function handleFile(type: DocType, file: File) {
    if (!appId) return;
    setError(null);
    setBusyType(type);
    try {
      const res = await api.upload(appId, type, file);
      setResults((prev) => ({ ...prev, [type]: res }));
      await loadChecklist(appId);
      await refresh();
    } catch (e) {
      const msg =
        e instanceof ApiError
          ? typeof e.detail === "string"
            ? e.detail
            : "Upload failed."
          : "Upload failed. Is the backend running?";
      setError(msg);
    } finally {
      setBusyType(null);
    }
  }

  return (
    <div>
      <ProgressSteps current="upload" />

      <div className="mb-6">
        <h1 className="text-2xl font-bold">Upload your documents</h1>
        <p className="text-muted-foreground">
          Upload an image or PDF. OCR runs automatically and fills your form.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ---- Upload cards ---- */}
        <div className="grid gap-4 lg:col-span-2 sm:grid-cols-2">
          {UPLOADS.map((cfg) => (
            <UploadCard
              key={cfg.type}
              config={cfg}
              busy={busyType === cfg.type}
              result={results[cfg.type]}
              onFile={(file) => handleFile(cfg.type, file)}
            />
          ))}
        </div>

        {/* ---- Sidebar: checklist + next ---- */}
        <div className="space-y-4">
          <DocumentChecklist items={checklist} />
          <Button
            className="w-full"
            onClick={() => router.push("/chat")}
            disabled={!appId}
          >
            Continue to assistant <ArrowRight className="h-4 w-4" />
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            You can also skip uploads and fill everything via chat.
          </p>
        </div>
      </div>
    </div>
  );
}

function UploadCard({
  config,
  busy,
  result,
  onFile,
}: {
  config: UploadCardConfig;
  busy: boolean;
  result?: OcrResult;
  onFile: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const Icon = config.icon;
  const extracted = result?.extracted ?? {};
  const extractedEntries = Object.entries(extracted).filter(([, v]) => v);

  return (
    <Card className={result ? "border-emerald-300" : undefined}>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base">{config.title}</CardTitle>
          </div>
        </div>
        <CardDescription>{config.desc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
        <Button
          variant={result ? "secondary" : "default"}
          className="w-full"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Reading…
            </>
          ) : result ? (
            <>
              <ScanLine className="h-4 w-4" /> Re-upload
            </>
          ) : (
            <>
              <UploadIcon className="h-4 w-4" /> Choose file
            </>
          )}
        </Button>

        {result && (
          <div className="rounded-lg bg-secondary/50 p-3 text-xs">
            <div className="mb-1 flex items-center gap-1 font-medium text-emerald-600">
              <CheckCircle2 className="h-4 w-4" /> {result.filename}
            </div>
            {extractedEntries.length > 0 ? (
              <ul className="space-y-0.5">
                {extractedEntries.map(([k, v]) => (
                  <li key={k}>
                    <span className="text-muted-foreground">
                      {k.replace(/_/g, " ")}:
                    </span>{" "}
                    <span className="font-medium">{v}</span>
                  </li>
                ))}
              </ul>
            ) : result.note ? (
              <p className="text-amber-600">{result.note}</p>
            ) : (
              <p className="text-muted-foreground">
                No fields auto-detected — you can add them via chat/review.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
