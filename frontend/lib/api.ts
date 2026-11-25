export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public manualPath?: string) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      credentials: "same-origin",
      cache: "no-store",
      ...rest,
      headers: json !== undefined ? { "content-type": "application/json", ...headers } : headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(0, "offline", "offline");
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.code ?? "error", body.message ?? "error", body.manual_path);
  return body as T;
}

export type Me = { id: string; name: string; email: string; role: string; locale: string; household_id: string | null; org_id: string | null; case_id?: string | null };
export type RuleRef = { rule_id: string; version: string; source_url: string; stale?: boolean; message?: string };
export type Field = { name: string; value: string | null; confidence: number; needs_check: boolean; reason: string | null; source_span: { text: string } | null; confirmed_by: string | null };
export type Doc = { id: string; kind: string; person_id: string | null; filename: string; status: string; fields: Field[]; read_mode: string | null; created_at: string; duplicate_of?: string; message?: string; deadline?: Deadline };
export type Reminder = { id: string; offset: string; channel: string; send_at: string; status: string; consequence: string };
export type Deadline = { id: string; case_id: string | null; kind: string; title: string; due_at: string | null; place: string | null; status: string; travel_plan: string | null; source_document_id: string | null; rule: RuleRef; reminders: Reminder[] };
export type Citation = { kind: string; ref: string; label: string; fetched_at?: string };
