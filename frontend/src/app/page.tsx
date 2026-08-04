"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  FileText,
  IdCard,
  MessageSquare,
  ScanLine,
  Sparkles,
  Upload,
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
import { useApplication } from "@/hooks/use-application";

export default function HomePage() {
  const router = useRouter();
  const { start, seed } = useApplication();
  const [busy, setBusy] = useState<string | null>(null);

  async function begin(next: string, docType?: "dl" | "aadhaar") {
    setBusy(next + (docType ?? ""));
    try {
      await start();
      const query = docType ? `?doc=${docType}` : "";
      router.push(`${next}${query}`);
    } finally {
      setBusy(null);
    }
  }

  async function tryDemo() {
    setBusy("demo");
    try {
      await seed();
      router.push("/review");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <ProgressSteps current="home" />

      {/* ---- Hero ---- */}
      <section className="mb-10 text-center">
        <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-primary">
          <Sparkles className="h-4 w-4" /> AI-assisted • 100% free & offline
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
          AI RTO Form Assistant
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
          Upload your Driving Licence and Aadhaar, let OCR read your details, and
          our assistant will fill your RTO&nbsp;Address&nbsp;Change application —
          ready to download as a PDF.
        </p>

        {/* ---- Primary actions ---- */}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            size="lg"
            onClick={() => begin("/upload", "dl")}
            disabled={!!busy}
          >
            <IdCard className="h-5 w-5" /> Upload Driving Licence
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => begin("/upload", "aadhaar")}
            disabled={!!busy}
          >
            <Upload className="h-5 w-5" /> Upload Aadhaar
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => begin("/upload")}
            disabled={!!busy}
          >
            <FileText className="h-5 w-5" /> Start Form
          </Button>
        </div>

        <button
          onClick={tryDemo}
          disabled={!!busy}
          className="mt-4 text-sm text-primary underline-offset-4 hover:underline disabled:opacity-50"
        >
          or try it with sample data →
        </button>
      </section>

      {/* ---- How it works ---- */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: ScanLine,
            title: "1. Scan documents",
            desc: "Tesseract OCR extracts your name, DOB, address, DL and Aadhaar numbers automatically.",
          },
          {
            icon: MessageSquare,
            title: "2. Chat fills the gaps",
            desc: "The assistant asks only for what's still missing — like your new address and mobile.",
          },
          {
            icon: FileText,
            title: "3. Download your form",
            desc: "Review, edit, and generate a filled Address Change PDF ready for the RTO.",
          },
        ].map(({ icon: Icon, title, desc }) => (
          <Card key={title}>
            <CardHeader>
              <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
                <Icon className="h-6 w-6" />
              </div>
              <CardTitle className="text-lg">{title}</CardTitle>
              <CardDescription>{desc}</CardDescription>
            </CardHeader>
            <CardContent />
          </Card>
        ))}
      </section>
    </div>
  );
}
