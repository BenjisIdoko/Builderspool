'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireSellerOwner } from '@/lib/seller/session';
import { safeAction } from '@/lib/actions/safe';
import { compareBusinessNames } from '@/lib/kyc/nameMatch';
import { cleanPhone } from '@/lib/verification/phone';
import { recalculateSellerTier } from '@/lib/verification/sync';
import { resolveBankAccountByName } from '@/lib/payments/resolveAccount';
import { getSetting } from '@/lib/settings';

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v.trim() : '';
}

// Tier 0 needs a phone number on the account. Saved by the owner; the number is not
// confirmed by text yet (that needs the SMS provider), only collected.
export const saveSellerPhoneAction = safeAction(async (formData: FormData) => {
  const owner = await requireSellerOwner();
  const phone = cleanPhone(text(formData, 'phone'));
  if (!phone) throw new Error('Enter a valid phone number, for example 08012345678.');
  await prisma.user.update({ where: { id: owner.userId }, data: { phone } });
  await recalculateSellerTier(owner.sellerId, owner.userId);
  revalidatePath('/seller', 'layout');
  return { ok: true as const };
});

// Tier 0 needs a bank account. The FIRST entry is saved straight away so nobody is blocked;
// any later change goes through the emailed code and ops review in kyc/bank-actions.ts.
export const saveFirstBankDetailsAction = safeAction(async (formData: FormData) => {
  const owner = await requireSellerOwner();
  const bankName = text(formData, 'bankName');
  const accountNumber = text(formData, 'bankAccountNumber').replace(/\s/g, '');
  const accountName = text(formData, 'bankAccountName');
  if (bankName.length < 2) throw new Error('Enter the bank name.');
  if (!/^\d{10}$/.test(accountNumber)) throw new Error('A Nigerian bank account number has 10 digits.');
  if (accountName.length < 3) throw new Error('Enter the account name.');

  const [profile, user] = await Promise.all([
    prisma.sellerProfile.findUniqueOrThrow({ where: { userId: owner.sellerId }, select: { bankAccountNumber: true, cacVerifiedAt: true, cacVerifiedCompanyName: true } }),
    prisma.user.findUniqueOrThrow({ where: { id: owner.userId }, select: { name: true, businessName: true } }),
  ]);
  if (profile.bankAccountNumber) throw new Error('Bank details are already on file. Use Change bank details on the verification page.');

  // Optional: ask Paystack who owns the account. If it can't say (off, unknown bank, outage), save what was typed.
  let savedAccountName = accountName;
  if ((await getSetting<boolean>('tiers.bankLookupEnabled')) === true) {
    const found = await resolveBankAccountByName({ bankName, accountNumber });
    if (found.ok) savedAccountName = found.accountName;
  }
  const registryName = profile.cacVerifiedAt ? profile.cacVerifiedCompanyName : null;
  const bankNameMatch = compareBusinessNames(savedAccountName, registryName ?? user.businessName ?? user.name);
  // updateMany so a second submit that raced the first cannot overwrite details already saved.
  const { count } = await prisma.sellerProfile.updateMany({
    where: { userId: owner.sellerId, bankAccountNumber: null },
    data: { bankName, bankAccountNumber: accountNumber, bankAccountName: savedAccountName, bankNameMatch },
  });
  if (count === 0) throw new Error('Bank details are already on file. Use Change bank details on the verification page.');
  await recalculateSellerTier(owner.sellerId, owner.userId);
  revalidatePath('/seller', 'layout');
  return { ok: true as const };
});
