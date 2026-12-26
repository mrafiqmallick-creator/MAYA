export const BILLING_CONFIG = {
  appName: 'MAYA AI',
  ownerEmail: 'mrafiqmallick@gmail.com',
  upiId: '8092024496@ybl',
  payeeName: 'MAYA AI',
  currency: 'INR',
  premiumPriceInr: 99,
  planLabel: 'Lifetime Premium',
  freeLimits: {
    dailyMessages: 20,
    dailyImages: 2,
    maxMemories: 3,
    maxCustomGems: 0, // Built-in Gems remain free; custom Gems require Lifetime Premium
  },
} as const;

export function buildUpiPaymentUri(params: {
  orderRef: string;
  amountInr?: number;
  note?: string;
}): string {
  const amount = params.amountInr ?? BILLING_CONFIG.premiumPriceInr;
  const note = params.note ?? `MAYA Lifetime ${params.orderRef}`;
  const query = new URLSearchParams({
    pa: BILLING_CONFIG.upiId,
    pn: BILLING_CONFIG.payeeName,
    am: String(amount),
    cu: BILLING_CONFIG.currency,
    tn: note.slice(0, 50),
    tr: params.orderRef.replace(/[^A-Za-z0-9]/g, '').slice(0, 30),
  });
  return `upi://pay?${query.toString()}`;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return normalizeEmail(email) === normalizeEmail(BILLING_CONFIG.ownerEmail);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/** Standard Indian UPI UTR / RRN is 12 numeric digits. */
export function isValidUtr(utr: string): boolean {
  return /^\d{12}$/.test(utr.trim());
}
