// Tier 1 identity: a Nigerian NIN or BVN, each 11 digits.
export type IdentityType = 'NIN' | 'BVN';

export function cleanIdentity(type: string, raw: string): { type: IdentityType; number: string } | null {
  if (type !== 'NIN' && type !== 'BVN') return null;
  const number = raw.replace(/\s/g, '');
  return /^\d{11}$/.test(number) ? { type, number } : null;
}
