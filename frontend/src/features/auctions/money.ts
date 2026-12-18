/** Money helpers working in integer pence, so no floating-point rounding creeps in. */
export function toCents(value: string): number {
  const [whole, frac = ""] = value.trim().split(".");
  return Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2));
}

export function fromCents(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export const isMoney = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim());
