import type {
  AnswerValue,
  ApiErrorPayload,
  AuthMeResponse,
  CreateFormInput,
  DailySubmissionPoint,
  DevLoginInput,
  FieldAnalyticsItem,
  FormDetail,
  FormSettings,
  FormSummary,
  FormTheme,
  LayoutMode,
  ReplaceFieldsInput,
  SubmissionRecord,
  UpdateFormInput,
  User,
} from "@/shared/types";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    ...init,
  });

  if (!res.ok) {
    let payload: ApiErrorPayload | null = null;
    try {
      payload = (await res.json()) as ApiErrorPayload;
    } catch {
      payload = null;
    }
    throw new ApiClientError(
      res.status,
      payload?.error?.code ?? "REQUEST_FAILED",
      payload?.error?.message ?? `Request failed with status ${res.status}`,
      payload?.error?.details
    );
  }

  return (await res.json()) as T;
}

export interface PublicFormPayload {
  form: {
    id: string;
    slug: string;
    title: string;
    description: string;
    layoutMode: LayoutMode;
    theme: FormTheme;
    settings: FormSettings;
    requireGoogleLogin: boolean;
    status: "draft" | "published" | "closed";
    closesAt: number | null;
    isClosed: boolean;
    isPreview: boolean;
    fields: FormDetail["fields"];
  };
  respondent: {
    email: string;
    name: string;
    avatarUrl: string | null;
  } | null;
  alreadySubmitted: {
    submittedAt: number;
    reason: "google_account" | "ip_limit";
  } | null;
}

export const api = {
  auth: {
    me: () => request<AuthMeResponse>("/api/auth/me"),
    devLogin: (input: DevLoginInput) =>
      request<{ user: User }>("/api/auth/dev-login", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    logout: () =>
      request<{ ok: boolean }>("/api/auth/logout", {
        method: "POST",
      }),
    googleLoginUrl: (redirect = "/dashboard") =>
      `/api/auth/google?redirect=${encodeURIComponent(redirect)}`,
  },

  forms: {
    searchResponses: (search: string) => request<{ matches: Array<{ id: string; formId: string; title: string; respondentName: string | null; respondentEmail: string | null; submittedAt: number }> }>(`/api/forms/search-responses?q=${encodeURIComponent(search)}`),
    list: () =>
      request<{
        forms: FormSummary[];
        stats: {
          totalForms: number;
          publishedForms: number;
          draftForms: number;
          totalSubmissions: number;
        };
        dailySubmissions: Array<{ date: string; count: number }>;
        recentSubmissions: Array<{ id: string; formId: string; title: string; submittedAt: number }>;
        failedDeliveries: Array<{ formId: string; title: string; count: number }>;
        }>("/api/forms"),
    get: (id: string) => request<{ form: FormDetail }>(`/api/forms/${id}`),
    create: (input: CreateFormInput) =>
      request<{ form: FormDetail }>("/api/forms", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    update: (id: string, input: UpdateFormInput) =>
      request<{ form: FormDetail }>(`/api/forms/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    replaceFields: (id: string, input: ReplaceFieldsInput) =>
      request<{ form: FormDetail }>(`/api/forms/${id}/fields`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    duplicate: (id: string) =>
      request<{ form: FormDetail }>(`/api/forms/${id}/duplicate`, {
        method: "POST",
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/api/forms/${id}`, {
        method: "DELETE",
      }),
  },

  submissions: {
    updateStatus: (formId: string, submissionId: string, status: { isRead?: boolean; isStarred?: boolean; isDone?: boolean }) =>
      request<{ ok: boolean }>(`/api/forms/${formId}/submissions/${submissionId}/status`, { method: "PATCH", body: JSON.stringify(status) }),
    list: (formId: string, page = 1, limit = 25, search = "", days = 0) =>
      request<{
        submissions: SubmissionRecord[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>(`/api/forms/${formId}/submissions?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}&days=${days}`),
    analytics: (formId: string) =>
      request<{
        totalSubmissions: number;
        latestSubmittedAt: number | null;
        dailyTimeline: DailySubmissionPoint[];
        fields: FieldAnalyticsItem[];
      }>(`/api/forms/${formId}/submissions/analytics`),
    remove: (formId: string, submissionId: string) =>
      request<{ ok: boolean }>(
        `/api/forms/${formId}/submissions/${submissionId}`,
        { method: "DELETE" }
      ),
    exportUrl: (formId: string, format: "csv" | "json") =>
      `/api/forms/${formId}/submissions/export?format=${format}`,
  },

  player: {
    getBySlug: (slug: string) =>
      request<PublicFormPayload>(`/api/f/${encodeURIComponent(slug)}`),
    submit: (slug: string, answers: Record<string, AnswerValue>, visitorKey?: string) =>
      request<{
        submissionId: string;
        submittedAt: number;
        thankYouScreen: FormSettings["thankYouScreen"];
      }>(`/api/f/${encodeURIComponent(slug)}/submit${visitorKey ? `?vid=${encodeURIComponent(visitorKey)}` : ""}`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      }),
  },
};
