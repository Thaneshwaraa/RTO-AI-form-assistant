/**
 * Typed API client for the FastAPI backend.
 * Base URL is configurable via NEXT_PUBLIC_API_URL (defaults to localhost:8000).
 */

import type {
  Application,
  ChatReply,
  ChecklistResult,
  DocType,
  OcrResult,
  PdfGenerateResult,
  ValidationResult,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

/** Thin wrapper that throws a helpful error on non-2xx responses. */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });

  if (!res.ok) {
    let detail: unknown;
    try {
      detail = (await res.json())?.detail;
    } catch {
      detail = res.statusText;
    }
    throw new ApiError(res.status, detail);
  }

  // 204 No Content
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(status: number, detail: unknown) {
    super(typeof detail === "string" ? detail : "Request failed");
    this.status = status;
    this.detail = detail;
  }
}

export const api = {
  // ---- Applications ----
  createApplication: () =>
    request<Application>("/api/applications", { method: "POST" }),

  getApplication: (id: number) =>
    request<Application>(`/api/applications/${id}`),

  listApplications: () => request<Application[]>("/api/applications"),

  updateApplication: (id: number, data: Partial<Application>) =>
    request<Application>(`/api/applications/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  seedSample: () =>
    request<Application>("/api/applications/seed", { method: "POST" }),

  validate: (id: number) =>
    request<ValidationResult>(`/api/applications/${id}/validate`),

  checklist: (id: number) =>
    request<ChecklistResult>(`/api/applications/${id}/checklist`),

  // ---- Upload / OCR (multipart — no JSON header) ----
  upload: async (
    applicationId: number,
    docType: DocType,
    file: File
  ): Promise<OcrResult> => {
    const form = new FormData();
    form.append("application_id", String(applicationId));
    form.append("doc_type", docType);
    form.append("file", file);

    const res = await fetch(`${API_BASE}/api/upload`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      let detail: unknown;
      try {
        detail = (await res.json())?.detail;
      } catch {
        detail = res.statusText;
      }
      throw new ApiError(res.status, detail);
    }
    return (await res.json()) as OcrResult;
  },

  // ---- Chat ----
  startChat: (id: number) =>
    request<ChatReply>(`/api/chat/${id}/start`),

  sendMessage: (applicationId: number, message: string) =>
    request<ChatReply>("/api/chat", {
      method: "POST",
      body: JSON.stringify({ application_id: applicationId, message }),
    }),

  // ---- PDF ----
  generatePdf: (id: number, form = "form2") =>
    request<PdfGenerateResult>(
      `/api/pdf/${id}/generate?form=${encodeURIComponent(form)}`,
      { method: "POST" }
    ),

  downloadUrl: (filename: string) => `${API_BASE}/api/pdf/download/${filename}`,
};
