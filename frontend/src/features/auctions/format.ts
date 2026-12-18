const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

/** Display only: never use for money arithmetic. */
export const formatGBP = (value: string | number) => gbp.format(Number(value));

export const userTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** All dates render in the viewer's local timezone, with a short label (e.g. "18 Dec 2026, 13:37 GMT"). */
export const formatDateTime = (d: Date | string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(d));

export const formatDate = (d: Date | string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(d));

export const formatTime = (d: Date | string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(d));

/** Short label for the viewer's timezone, e.g. "GMT" or "GMT+1". */
export const timeZoneLabel = () =>
  new Intl.DateTimeFormat("en-GB", { timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? userTimeZone();

/** Value for <input type="datetime-local"> in local time. */
export function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function humanDuration(ms: number): string {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"}`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}${mins % 60 ? ` ${mins % 60} min` : ""}`;
  return `${Math.round(hours / 24)} days`;
}
