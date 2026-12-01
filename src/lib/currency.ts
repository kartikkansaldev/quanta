/**
 * Formats an integer/number amount in Indian Rupees using the en-IN grouping system,
 * e.g. 125000 -> "₹1,25,000".
 */
export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString('en-IN')}`;
}
