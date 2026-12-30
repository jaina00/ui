import type { ManagedOwner } from "./api";

export function ukToday(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function formatUkDate(value: string): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function formatUkTimestamp(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
  }).format(new Date(value));
}

export function formatPercentage(value: string): string {
  return value.includes(".")
    ? value.replace(/0+$/, "").replace(/\.$/, "")
    : value;
}

export function allocationUnits(value: string): number | null {
  if (!/^(?:\d{1,3})(?:\.\d{1,4})?$/.test(value)) return null;
  const [whole, decimal = ""] = value.split(".");
  return Number(whole) * 10000 + Number(decimal.padEnd(4, "0"));
}

export function equalShares(count: number): string[] {
  if (count < 1) return [];
  const base = Math.floor(10000 / count);
  const remainder = 10000 - base * count;
  return Array.from({ length: count }, (_, index) => {
    const units = base + (index >= count - remainder ? 1 : 0);
    return (units / 100).toFixed(2).replace(/\.?0+$/, "");
  });
}

export function ownerName(
  owner: Pick<
    ManagedOwner,
    "firstName" | "middleNames" | "lastName" | "companyName"
  >,
): string {
  return (
    owner.companyName ||
    [owner.firstName, owner.middleNames, owner.lastName]
      .filter(Boolean)
      .join(" ")
  );
}
