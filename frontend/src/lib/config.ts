// Public runtime config. NEXT_PUBLIC_* values are inlined at build time, so each must be referenced literally.
// Empty API_URL means "same origin" (useful behind a reverse proxy); set it in every real deployment.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

/** WebSocket base URL: NEXT_PUBLIC_WS_URL, else NEXT_PUBLIC_API_URL with http(s) swapped for ws(s). */
export function wsBaseUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_WS_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  if (API_URL) return API_URL.replace(/^http/, "ws");
  if (typeof window !== "undefined") return window.location.origin.replace(/^http/, "ws");
  return "";
}
