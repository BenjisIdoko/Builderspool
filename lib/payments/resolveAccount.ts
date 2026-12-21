// Optional bank-name lookup (Paystack). Off unless the admin setting tiers.bankLookupEnabled is on.
// It only ever helps: a failure or timeout returns { ok: false } and the caller saves what was typed.

const BASE = 'https://api.paystack.co';
const TIMEOUT_MS = 8000;

export type Bank = { name: string; code: string };
export type ResolveResult = { ok: true; accountName: string } | { ok: false; error: string };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// Common short forms people type that are not the bank's registered name.
const SHORT_FORMS: Record<string, string> = { gtbank: 'guarantytrustbank', gtb: 'guarantytrustbank', uba: 'unitedbankforafrica', fcmb: 'firstcitymonumentbank' };

// Pure: pick the Paystack bank code for a typed bank name. An exact name wins over a longer name containing it.
export function matchBankCode(banks: Bank[], typed: string): string | null {
  const key = norm(typed);
  if (!key) return null;
  const target = SHORT_FORMS[key] ?? key;
  const exact = banks.find((b) => norm(b.name) === target);
  if (exact) return exact.code;
  const contains = banks.filter((b) => norm(b.name).includes(target));
  return contains.length === 1 ? contains[0].code : null;
}

async function paystackGet(path: string): Promise<unknown> {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error('not configured');
  const res = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
  if (!res.ok) throw new Error(`status ${res.status}`);
  return res.json();
}

// Resolve the account holder's name for a typed bank name and account number. Never logs the account number.
export async function resolveBankAccountByName(input: { bankName: string; accountNumber: string }): Promise<ResolveResult> {
  try {
    const list = (await paystackGet('/bank?country=nigeria&perPage=100')) as { data?: Bank[] };
    const code = matchBankCode(list.data ?? [], input.bankName);
    if (!code) return { ok: false, error: 'bank not recognised' };
    const out = (await paystackGet(`/bank/resolve?account_number=${encodeURIComponent(input.accountNumber)}&bank_code=${encodeURIComponent(code)}`)) as { status?: boolean; data?: { account_name?: string } };
    const accountName = out.data?.account_name?.trim();
    return out.status && accountName ? { ok: true, accountName } : { ok: false, error: 'account not found' };
  } catch {
    return { ok: false, error: 'lookup unavailable' };
  }
}
