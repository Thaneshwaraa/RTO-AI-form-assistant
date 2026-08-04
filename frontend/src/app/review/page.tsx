"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ProgressSteps } from "@/components/progress-steps";
import { getStoredAppId } from "@/hooks/use-application";
import { api, ApiError } from "@/lib/api";
import type { Application, ValidationError } from "@/lib/types";

type FormState = Partial<Application>;

export default function ReviewPage() {
  const router = useRouter();
  const [appId, setAppId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const id = getStoredAppId();
    if (!id) {
      router.replace("/");
      return;
    }
    setAppId(id);
    api
      .getApplication(id)
      .then((app) => setForm(app))
      .catch(() => setLoadError("Could not load your application."))
      .finally(() => setLoading(false));
  }, [router]);

  function update(field: keyof Application, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => {
      const { [field]: _, ...rest } = e;
      return rest;
    });
  }

  function applyErrors(list: ValidationError[]) {
    const map: Record<string, string> = {};
    list.forEach((e) => (map[e.field] = e.message));
    setErrors(map);
  }

  async function save(): Promise<boolean> {
    if (!appId) return false;
    setSaving(true);
    try {
      await api.updateApplication(appId, form);
      const result = await api.validate(appId);
      applyErrors(result.errors);
      setSavedAt(new Date().toLocaleTimeString());
      return result.valid;
    } catch (e) {
      const msg =
        e instanceof ApiError && typeof e.detail === "string"
          ? e.detail
          : "Could not save. Is the backend running?";
      setLoadError(msg);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveAndContinue() {
    const valid = await save();
    if (valid) router.push("/generate");
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-20 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading your details…
      </div>
    );
  }

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <div>
      <ProgressSteps current="review" />

      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold">Review &amp; edit</h1>
          <p className="text-muted-foreground">
            Confirm your details before generating the form.
          </p>
        </div>
        {savedAt && (
          <span className="text-xs text-muted-foreground">Saved at {savedAt}</span>
        )}
      </div>

      {loadError && (
        <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {loadError}
        </div>
      )}

      {hasErrors && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Please fix the highlighted fields before continuing.</span>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* ---- Applicant details ---- */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Applicant Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Full Name" field="name" form={form} errors={errors} onChange={update} />
            <Field label="Date of Birth (DD/MM/YYYY)" field="dob" form={form} errors={errors} onChange={update} placeholder="14/08/1992" />
            <Field label="Driving Licence Number" field="dl_number" form={form} errors={errors} onChange={update} />
            <Field label="Aadhaar Number" field="aadhaar_number" form={form} errors={errors} onChange={update} placeholder="1234 5678 9012" />
          </CardContent>
        </Card>

        {/* ---- Contact ---- */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contact</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Mobile" field="mobile" form={form} errors={errors} onChange={update} placeholder="9876543210" />
            <Field label="Email" field="email" form={form} errors={errors} onChange={update} placeholder="you@example.com" />
            <Field label="New PIN Code" field="new_pincode" form={form} errors={errors} onChange={update} placeholder="625001" />
          </CardContent>
        </Card>

        {/* ---- Addresses ---- */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Current Address</CardTitle>
          </CardHeader>
          <CardContent>
            <TextareaField field="current_address" form={form} errors={errors} onChange={update} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">New Address</CardTitle>
          </CardHeader>
          <CardContent>
            <TextareaField field="new_address" form={form} errors={errors} onChange={update} />
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save
        </Button>
        <Button onClick={saveAndContinue} disabled={saving}>
          Save &amp; continue <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

/* ---- Reusable fields ---- */
function Field({
  label,
  field,
  form,
  errors,
  onChange,
  placeholder,
}: {
  label: string;
  field: keyof Application;
  form: FormState;
  errors: Record<string, string>;
  onChange: (f: keyof Application, v: string) => void;
  placeholder?: string;
}) {
  const err = errors[field as string];
  return (
    <div className="space-y-1.5">
      <Label htmlFor={field as string}>{label}</Label>
      <Input
        id={field as string}
        value={(form[field] as string) ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(field, e.target.value)}
        className={err ? "border-destructive focus-visible:ring-destructive" : ""}
      />
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}

function TextareaField({
  field,
  form,
  errors,
  onChange,
}: {
  field: keyof Application;
  form: FormState;
  errors: Record<string, string>;
  onChange: (f: keyof Application, v: string) => void;
}) {
  const err = errors[field as string];
  return (
    <div className="space-y-1.5">
      <Textarea
        value={(form[field] as string) ?? ""}
        placeholder={"Street\nCity\nState\nPIN"}
        onChange={(e) => onChange(field, e.target.value)}
        className={err ? "border-destructive focus-visible:ring-destructive" : ""}
        rows={4}
      />
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}
