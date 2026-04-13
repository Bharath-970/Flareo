export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  JPY: '¥',
  CNY: '¥',
  RUB: '₽',
  AUD: 'A$',
  CAD: 'C$',
};

/**
 * Returns the symbol for a given currency code (e.g., 'USD' -> '$').
 * Falls back to the code if no symbol is found.
 */
export function getCurrencySymbol(code: string): string {
  return CURRENCY_SYMBOLS[code] || code;
}
