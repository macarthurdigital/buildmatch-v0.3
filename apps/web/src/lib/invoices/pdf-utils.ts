/**
 * Shared PDF layout helpers for invoice/receipt generation.
 * Used by Stripe receipt PDF and client invoice merge.
 */

export const A4_SIZE = { width: 595, height: 842 } as const;

export function formatCurrency(amount: number): string {
  return `$${amount.toLocaleString("en-AU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}
