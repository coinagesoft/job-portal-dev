/**
 * Currency helpers – always show the symbol of the job's own currency
 * (USD -> $, INR -> ₹, EUR -> €, ...). Currencies that have no short symbol
 * (e.g. AED, SAR) fall back to their code, e.g. "AED 6,000".
 */

const symbolCache = {};

export const getCurrencySymbol = (currency) => {
  const code = String(currency || "").trim().toUpperCase();
  if (!code) return "";
  if (symbolCache[code] !== undefined) return symbolCache[code];

  let symbol = code;
  try {
    const part = new Intl.NumberFormat("en", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((p) => p.type === "currency");
    if (part?.value) symbol = part.value;
  } catch {
    // Unknown / invalid currency code – keep the code itself.
  }

  symbolCache[code] = symbol;
  return symbol;
};

/**
 * Formats one amount with the currency's symbol, e.g. (6, "USD") -> "$6".
 * Code-style symbols (AED, SAR...) get a space: "AED 6".
 * Returns null for empty / invalid amounts.
 */
export const formatCurrencyAmount = (amount, currency, locale) => {
  if (amount === null || amount === undefined || amount === "") return null;
  const num = Number(amount);
  if (Number.isNaN(num)) return null;

  const symbol = getCurrencySymbol(currency);
  const text = num.toLocaleString(locale);
  if (!symbol) return text;
  return /^[A-Za-z]+$/.test(symbol) ? `${symbol} ${text}` : `${symbol}${text}`;
};