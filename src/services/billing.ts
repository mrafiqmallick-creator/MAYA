import type { BillingState, DailyUsage, PaymentRequest, PlanTier } from '../types';
import { BILLING_CONFIG, isOwnerEmail, normalizeEmail } from '../config/billing';
import { uid } from '../utils/id';

const BILLING_KEY = 'maya_v1_billing';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyUsage(): DailyUsage {
  return { dateKey: getTodayKey(), messages: 0, images: 0 };
}

export function normalizeUsage(usage?: DailyUsage | null): DailyUsage {
  const today = getTodayKey();
  if (!usage || usage.dateKey !== today) {
    return createEmptyUsage();
  }
  return usage;
}

export function loadBillingState(): BillingState {
  try {
    const raw = localStorage.getItem(BILLING_KEY);
    if (!raw) {
      return {
        account: null,
        users: [],
        requests: [],
        usage: createEmptyUsage(),
        ownerPasscodeHash: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<BillingState>;
    return {
      account: parsed.account ?? null,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      usage: normalizeUsage(parsed.usage),
      ownerPasscodeHash: parsed.ownerPasscodeHash ?? null,
    };
  } catch {
    return {
      account: null,
      users: [],
      requests: [],
      usage: createEmptyUsage(),
      ownerPasscodeHash: null,
    };
  }
}

export function saveBillingState(state: BillingState): void {
  try {
    localStorage.setItem(BILLING_KEY, JSON.stringify(state));
  } catch {
    // Storage quota guard
  }
}

export function hasActiveLifetimeForEmail(
  requests: PaymentRequest[],
  email: string | null | undefined,
): boolean {
  if (!email) return false;
  if (isOwnerEmail(email)) return true;
  const normalized = normalizeEmail(email);
  return requests.some(
    (r) => normalizeEmail(r.email) === normalized && r.status === 'approved',
  );
}

export function hasPendingRequestForEmail(
  requests: PaymentRequest[],
  email: string | null | undefined,
): boolean {
  if (!email) return false;
  const normalized = normalizeEmail(email);
  return requests.some(
    (r) => normalizeEmail(r.email) === normalized && r.status === 'pending',
  );
}

export function computePlanTier(state: BillingState): PlanTier {
  const email = state.account?.email;
  if (!email) return 'free';
  if (isOwnerEmail(email)) return 'owner';
  return hasActiveLifetimeForEmail(state.requests, email) ? 'lifetime' : 'free';
}

export function getLatestRequestForEmail(
  requests: PaymentRequest[],
  email: string | null | undefined,
): PaymentRequest | null {
  if (!email) return null;
  const normalized = normalizeEmail(email);
  const matching = requests
    .filter((r) => normalizeEmail(r.email) === normalized)
    .sort((a, b) => b.createdAt - a.createdAt);
  return matching[0] ?? null;
}

export function getApprovedRequestForEmail(
  requests: PaymentRequest[],
  email: string | null | undefined,
): PaymentRequest | null {
  if (!email) return null;
  const normalized = normalizeEmail(email);
  const matching = requests
    .filter((r) => normalizeEmail(r.email) === normalized && r.status === 'approved')
    .sort((a, b) => (b.reviewedAt ?? b.createdAt) - (a.reviewedAt ?? a.createdAt));
  return matching[0] ?? null;
}

export function createOrderRef(): string {
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `MY${stamp}${suffix}`;
}

export function createPaymentRequest(params: {
  email: string;
  payerName: string;
  orderRef: string;
  utr: string;
  note?: string;
}): PaymentRequest {
  return {
    id: uid('pay'),
    orderRef: params.orderRef,
    email: normalizeEmail(params.email),
    payerName: params.payerName.trim(),
    amountInr: BILLING_CONFIG.premiumPriceInr,
    upiId: BILLING_CONFIG.upiId,
    utr: params.utr.trim(),
    note: params.note?.trim() || undefined,
    status: 'pending',
    createdAt: Date.now(),
  };
}

export async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    // Fallback if SubtleCrypto is unavailable on insecure origins
    let h = 2166136261;
    for (let i = 0; i < value.length; i++) {
      h ^= value.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv_${(h >>> 0).toString(16)}`;
  }
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
