import { API_URL } from "@/lib/config";

const REFRESH_KEY = "ga_refresh_token";

// Access token lives in memory only; refresh token in localStorage.
let accessToken: string | null = null;

export const tokenStore = {
  get access() {
    return accessToken;
  },
  get refresh(): string | null {
    return typeof window === "undefined" ? null : localStorage.getItem(REFRESH_KEY);
  },
  set(access: string, refresh?: string) {
    accessToken = access;
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    accessToken = null;
    if (typeof window !== "undefined") localStorage.removeItem(REFRESH_KEY);
  },
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public data: unknown,
  ) {
    super(`API error ${status}`);
  }

  /** DRF field errors as { field: "first message" }. */
  get fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    if (this.data && typeof this.data === "object") {
      for (const [k, v] of Object.entries(this.data as Record<string, unknown>)) {
        out[k] = Array.isArray(v) ? String(v[0]) : String(v);
      }
    }
    return out;
  }

  get detail(): string | undefined {
    const d = (this.data as { detail?: string } | null)?.detail;
    return d;
  }
}

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  auth?: boolean;
};

let refreshing: Promise<string | null> | null = null;

/** Exchange the refresh token for a new access token (single-flight). */
export function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStore.refresh;
  if (!refresh) return Promise.resolve(null);
  if (!refreshing) {
    refreshing = fetch(`${API_URL}/api/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    })
      .then(async (res) => {
        if (!res.ok) {
          tokenStore.clear();
          return null;
        }
        const data = (await res.json()) as { access: string; refresh?: string };
        tokenStore.set(data.access, data.refresh);
        return data.access;
      })
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

async function send(path: string, options: RequestOptions) {
  const { body, auth = true, headers, ...rest } = options;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const finalHeaders = new Headers(headers);
  if (body !== undefined && !isForm) finalHeaders.set("Content-Type", "application/json");
  if (auth && tokenStore.access) finalHeaders.set("Authorization", `Bearer ${tokenStore.access}`);
  return fetch(`${API_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let res = await send(path, options);

  // Auto-refresh once on 401 for authenticated calls.
  if (res.status === 401 && options.auth !== false && tokenStore.refresh) {
    const fresh = await refreshAccessToken();
    if (fresh) res = await send(path, options);
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

/** Authenticated download: the JWT lives in a header, so a plain link cannot be used. */
export async function apiBlob(path: string): Promise<{ blob: Blob; filename: string | null }> {
  let res = await send(path, {});
  if (res.status === 401 && tokenStore.refresh) {
    const fresh = await refreshAccessToken();
    if (fresh) res = await send(path, {});
  }
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
  const cd = res.headers.get("Content-Disposition") ?? "";
  const filename = /filename="?([^";]+)"?/i.exec(cd)?.[1] ?? null;
  return { blob: await res.blob(), filename };
}

export type HealthResponse = { status: "ok" };
export const getHealth = () => api<HealthResponse>("/api/health/", { auth: false });
