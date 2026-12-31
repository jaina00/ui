export function toPennies(value: string): bigint | null {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const [pounds, pence = ""] = trimmed.split(".");
  return BigInt(pounds) * BigInt(100) + BigInt(pence.padEnd(2, "0") || "0");
}

export function formatMoney(value: string): string {
  const negative = value.startsWith("-");
  const unsigned = negative ? value.slice(1) : value;
  const pennies = toPennies(unsigned);
  if (pennies === null) return "—";
  const pounds = (pennies / BigInt(100))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const pence = (pennies % BigInt(100)).toString().padStart(2, "0");
  return `${negative ? "−" : ""}£${pounds}.${pence}`;
}

export function penniesToDecimal(value: bigint): string {
  const negative = value < BigInt(0);
  const absolute = negative ? -value : value;
  return `${negative ? "-" : ""}${absolute / BigInt(100)}.${(absolute % BigInt(100)).toString().padStart(2, "0")}`;
}
