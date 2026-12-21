# Seller verification tiers: switch-on runbook

The tiers are built and switched off (`tiers.enabled` is false in Admin > Settings > Seller verification tiers). With it off, a seller must be KYC-approved to sell, exactly as before. Follow these steps in order to turn it on.

## Before the switch

1. **Migration applied.** `20261221120000_vendor_verification_tiers` adds the tier columns and the tier history table. It also moves every KYC-approved seller to Tier 2. Check: every `APPROVED` seller has `verificationTier = 2`. An approved seller who is still Tier 0 or has no tier 0 mark still sells (approval counts), but run the tier recalculation for them by opening and saving their level in Admin > Sellers.
2. **Code deployed with the switch still off.** Confirm the buyer catalogue count is the same as before the deploy (it must be, with tiers off).
3. **Set the limits** in Admin > Settings > Seller verification tiers. The defaults are suggestions only and the business owns the numbers: Tier 0 ₦1,000,000 per 30 days and ₦500,000 per order; Tier 1 ₦10,000,000 and ₦5,000,000; Tier 2 ₦100,000,000 and ₦30,000,000. Tier 3 limits are set per seller in Admin > Sellers > Details (Own limit boxes); they have none until you set them.
4. **Check each existing seller's level** in Admin > Sellers (open Details). Sellers who are not yet KYC-approved start at Tier 0 and only count as ready once their email, phone and bank account are on file.
5. **Know the held payouts rule.** Payouts also need Tier 1 (a confirmed NIN or BVN). Payouts themselves stay off until Paystack is live (`money.sellerPayoutsEnabled`).

## The switch

6. Pick a quiet hour. Count the live listings buyers can see (the catalogue "seller offers" tags).
7. Turn on **Use verification tiers**. Listings that sellers saved as drafts before are checked and published at that moment.
8. Count again. It will change only for sellers who have email verified, a phone number and a bank account but are not KYC-approved (they now show) and for suspended sellers (they never show). If a seller you expected has disappeared, they have no phone or bank on file: ask them to add both in Settings.
9. Open the seller dashboard of a test account and check the level card and limit meter.

## Switching back

Turn **Use verification tiers** off. Sellers return to the KYC-approved rule at once. Payouts stay held for a seller below Tier 1 who is not KYC-approved, so switching off never releases them. Tier data stays, so switching on again loses nothing.

## What to watch in the first week

- Admin > Verification > Identity checks: NIN and BVN waiting for confirmation. Sellers cannot be paid until confirmed.
- Sellers who hit 100% of their limit: they see the amount left and what to add to raise it.
- Admin > Sellers: a seller at the wrong level can be set by hand (reason required) and returned to automatic.

## Not done yet (decisions for the owner)

- Phone numbers are collected, not confirmed by text message (needs the SMS provider).
- NIN and BVN are confirmed by an admin; there is no identity-check provider.
- A lawyer should confirm the Tier 2 document list, whether SCUML applies, and how NIN and BVN are stored.

## Bank-name lookup (optional, off)

`tiers.bankLookupEnabled` asks Paystack for the account holder's name when a seller first adds a bank account, so wrong or mismatched accounts are caught. It is off and untested against live accounts. Paystack's test mode may not resolve real account numbers. Before switching it on, add a bank account for a test seller you control and check the name that comes back. If Paystack cannot answer, the seller's typed name is saved and nobody is blocked.
