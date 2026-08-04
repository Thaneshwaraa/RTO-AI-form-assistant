/** Shared TypeScript types mirroring the FastAPI schemas. */

export interface Application {
  id: number;
  name: string | null;
  dob: string | null;
  dl_number: string | null;
  aadhaar_number: string | null;
  current_address: string | null;
  new_address: string | null;
  new_pincode: string | null;
  mobile: string | null;
  email: string | null;
  status: string;
  generated_pdf: string | null;
  documents: string[];
  created_at: string | null;
  updated_at: string | null;
}

export interface OcrResult {
  doc_type: string;
  filename: string;
  extracted: Record<string, string | null>;
  raw_text: string;
  application: Application;
  note?: string | null;
}

export interface ChatReply {
  reply: string;
  field: string | null;
  done: boolean;
  missing: string[];
  application: Application;
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface ChecklistItem {
  key: string;
  label: string;
  done: boolean;
}

export interface ChecklistResult {
  items: ChecklistItem[];
}

export interface PdfGenerateResult {
  success: boolean;
  filename: string;
  download_url: string;
  application: Application;
}

export type DocType = "dl" | "aadhaar" | "photo";
