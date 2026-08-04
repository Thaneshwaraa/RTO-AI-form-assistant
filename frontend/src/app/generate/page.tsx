"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressSteps } from "@/components/progress-steps";
import { DocumentChecklist } from "@/components/document-checklist";
import { getStoredAppId } from "@/hooks/use-application";
import { api, ApiError } from "@/lib/api";
import type { Application, ChecklistItem, ValidationError } from "@/lib/types";

type FormKey = "form2" | "form20";

const FORM_OPTIONS: {
  key: FormKey;
  title: string;
  subtitle: string;
}[] = [
  {
    key: "form2",
    title: "Form 2 — Driving Licence",
    subtitle:
      "Application for Learner’s / Driving Licence, incl. Change of Address. Fills the real Form 2 PDF.",
  },
  {
    key: "form20",
    title: "Form 20 — Vehicle Registration",
    subtitle:
      "Application for Registration of a Motor Vehicle. Fills the owner & contact fields on the real Form 20 PDF.",
  },
];

export default function GeneratePage() {
  const router = useRouter();
  const [appId, setAppId] = useState<number | null>(null);
  const [app, setApp] = useState<Application | null>(null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormKey>("form2");

  useEffect(() => {
    const id = getStoredAppId();
    if (!id) {
      router.replace("/");
      return;
    }
    setAppId(id);
    Promise.all([api.getApplication(id), api.checklist(id), api.validate(id)])
      .then(([application, cl, val]) => {
        setApp(application);
        setChecklist(cl.items);
        setValidationErrors(val.errors);
        if (application.generated_pdf) {
          setFilename(application.generated_pdf);
          setDownloadUrl(api.downloadUrl(application.generated_pdf));
        }
      })
      .catch(() => setError("Could not load your application."))
      .finally(() => setLoading(false));
  }, [router]);

  async function generate() {
    if (!appId) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generatePdf(appId, form);
      setFilename(res.filename);
      setDownloadUrl(api.downloadUrl(res.filename));
      setValidationErrors([]);
    } catch (e) {
      if (e instanceof ApiError && e.detail && typeof e.detail === "object") {
        const detail = e.detail as { errors?: ValidationError[]; message?: string };
        setValidationErrors(detail.errors ?? []);
        setError(detail.message ?? "Please fix the errors and try again.");
      } else {
        setError("Could not generate the PDF. Is the backend running?");
      }
    } finally {
      setGenerating(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-20 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Preparing…
      </div>
    );
  }

  const canGenerate = validationErrors.length === 0;

  return (
    <div>
      <ProgressSteps current="generate" />

      <div className="mb-6">
        <h1 className="text-2xl font-bold">Generate your form</h1>
        <p className="text-muted-foreground">
          We&apos;ll stamp your details onto the real official RTO PDF — the form
          itself, not a generated copy.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* ---- Validation status ---- */}
          {validationErrors.length > 0 ? (
            <Card className="border-destructive/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-destructive">
                  <AlertCircle className="h-5 w-5" /> Fix these before generating
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm">
                  {validationErrors.map((e) => (
                    <li key={e.field} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />
                      <span>
                        <span className="font-medium capitalize">
                          {e.field.replace(/_/g, " ")}:
                        </span>{" "}
                        {e.message}
                      </span>
                    </li>
                  ))}
                </ul>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => router.push("/review")}
                >
                  <ArrowLeft className="h-4 w-4" /> Back to review
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-emerald-300">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" /> Ready to generate
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  All required fields are valid. Generate your PDF below.
                </p>
              </CardContent>
            </Card>
          )}

          {/* ---- Summary ---- */}
          {app && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Summary</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                <Summary label="Name" value={app.name} />
                <Summary label="DL Number" value={app.dl_number} />
                <Summary label="Mobile" value={app.mobile} />
                <Summary label="Email" value={app.email} />
                <Summary label="Current Address" value={app.current_address} span />
                <Summary label="New Address" value={app.new_address} span />
              </CardContent>
            </Card>
          )}

          {/* ---- Form picker ---- */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Choose the form to fill</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {FORM_OPTIONS.map((opt) => {
                const selected = form === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setForm(opt.key)}
                    className={`rounded-lg border p-4 text-left transition ${
                      selected
                        ? "border-primary ring-2 ring-primary/30"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium">
                      <FileText className="h-4 w-4 shrink-0" />
                      {opt.title}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {opt.subtitle}
                    </p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* ---- Actions ---- */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              onClick={generate}
              disabled={generating || !canGenerate}
            >
              {generating ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" /> Generating…
                </>
              ) : (
                <>
                  <FileText className="h-5 w-5" /> Generate PDF
                </>
              )}
            </Button>

            {downloadUrl && (
              <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
                <Button size="lg" variant="secondary" className="w-full">
                  <Download className="h-5 w-5" /> Download{" "}
                  {filename ? `(${filename.slice(0, 22)}…)` : ""}
                </Button>
              </a>
            )}
          </div>

          {error && !validationErrors.length && (
            <p className="text-sm text-destructive">{error}</p>
          )}

          {downloadUrl && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              ✅ Your form was generated and saved to the server&apos;s{" "}
              <code>generated_forms/</code> folder. Use the download button above.
            </div>
          )}
        </div>

        <div className="space-y-4">
          <DocumentChecklist items={checklist} />
        </div>
      </div>
    </div>
  );
}

function Summary({
  label,
  value,
  span,
}: {
  label: string;
  value: string | null;
  span?: boolean;
}) {
  return (
    <div className={span ? "sm:col-span-2" : ""}>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="whitespace-pre-line font-medium">
        {value || <span className="text-muted-foreground">—</span>}
      </div>
    </div>
  );
}
