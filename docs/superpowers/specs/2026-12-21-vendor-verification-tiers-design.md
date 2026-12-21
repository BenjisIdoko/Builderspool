# Vendor verification tiers: design

Status: draft for founder approval. Nothing is built yet.
Date: 2026-12-21

## Intent

Verification must never stop a seller from signing up or listing. A seller starts
selling straight away and unlocks more volume as they supply more proof, like
OPay's account tiers. Today approval is one yes/no switch: until an admin
approves KYC, buyers cannot see the seller's listings and the seller cannot bid
or accept orders.

## Decisions already made (founder)

| Tier | Seller supplies | How it is confirmed |
|---|---|---|
| 0 | Email, phone, bank account | Email by link (exists). Phone is collected, not confirmed, until the SMS provider is set up. Bank account name checked by lookup. |
| 1 | NIN or BVN | Identity check, or admin review until a provider is chosen |
| 2 | CAC, Tax ID, other business documents (EFCC, FIRS, CBN-based list to be confirmed by a lawyer) | Admin review. This is today's KYC flow. |
| 3 | Site visit, MOU and similar (details later) | Admin grants it by hand |

- **Payouts are held until Tier 1.** A Tier 0 seller can list and sell. The
  money is recorded and held, and released once they reach Tier 1.
- **Sales limits** (proposal, business-owned, editable in Admin, not hard-coded):

| Tier | Accepted in 30 days | Largest single order |
|---|---|---|
| 0 | ₦1,000,000 | ₦500,000 |
| 1 | ₦10,000,000 | ₦5,000,000 |
| 2 | ₦100,000,000 | ₦30,000,000 |
| 3 | set per seller (MOU) | set per seller |

These numbers are suggestions only. Per project convention, pricing and money
policy belong to the business, so the code ships with them as admin settings the
founder can change without a release.

## Goals

1. Anyone can sign up, add listings and receive orders without admin approval.
2. What a seller may do grows with their tier, and the rules are one place in code.
3. Money is only released to a seller whose identity is on file (Tier 1+).
4. Existing sellers are not broken by the change.
5. Admins can see each seller's tier, what is missing, and grant or lower a tier.

## Non-goals

- No limits or verification for buyers.
- No phone code check until the SMS provider exists.
- No decision on which legal registrations apply (SCUML, VAT). That list is for a lawyer.
- No change to pool engine rules, delivery pricing or Paystack.

## Approaches considered

**A. Derive the tier from existing fields only.** Compute the tier on the fly from
what is filled in (bank, ID number, `kycStatus`). No schema change.
- Pro: smallest change.
- Con: an admin cannot grant Tier 3 or lower someone by hand; "ID number present"
  is not "ID checked"; limits cannot differ per seller.

**B. Store an explicit tier on the seller (recommended).** Add `verificationTier`
(0–3) to `SellerProfile`, set by the system for Tiers 0–1 when the checks pass and
by admin review for Tiers 2–3, with a small history log. Limits come from admin
settings, with an optional per-seller override for Tier 3.
- Pro: one clear value to gate on; admin control; auditable; works for MOU limits.
- Con: one additive migration and a backfill.

**C. Separate verification records table** (one row per check: bank, ID, CAC...),
with the tier computed from rows.
- Pro: most flexible, best long-term audit trail.
- Con: the most code and review for a team of one; not needed to launch.

**Recommendation: B**, with a history table so C can grow out of it later.

## Design (approach B)

### Data (additive migration only)

- `SellerProfile.verificationTier Int @default(0)`.
- `SellerProfile.limitOverrideMonthly` and `limitOverrideSingle` (nullable, for Tier 3 / MOU).
- Phone on the seller (check whether `User.phone` already exists before adding),
  with `phoneVerifiedAt` (null until SMS exists).
- Identity: store the **type and a masked tail** of the NIN/BVN plus the check
  result and time, not the full number, unless the provider requires it.
  (Existing `idType`/`idNumber` fields stay for current records.)
- `SellerTierEvent` (seller, from, to, reason, who, when).
- New admin settings in `lib/settings/definitions.ts`: monthly and single-order
  limit per tier, warning percentage (80), `tiers.enabled` switch.

### How a tier is reached

- **Tier 0:** automatic when email is verified, a phone number is saved and a
  bank account is saved with the account name looked up and not mismatched. First
  entry of bank details needs no review (otherwise it is a blocker).
- **Tier 1:** automatic when the NIN/BVN check passes. Until a provider is
  chosen, the seller submits it and an admin confirms it in the existing
  verification queue.
- **Tier 2:** today's KYC submission (CAC, Tax ID, address, documents). Admin
  approval sets Tier 2. The existing CAC registry check stays.
- **Tier 3:** admin only.
- **Lowering:** admin can lower or suspend. Suspension keeps its current meaning
  (cannot bid or be awarded).

### What changes in behaviour

| Today | After |
|---|---|
| Buyers see a listing only if the seller's KYC is APPROVED | Buyers see it if the listing is live, in stock and the seller is not suspended |
| Bidding and accepting awards need KYC APPROVED | Need not suspended, and within the tier limit |
| Listings stay as drafts until KYC approval | Go live as soon as they pass the existing listing checks |
| Bank changes need KYC APPROVED, an emailed code and ops review | First entry is free. Later changes keep the code and ops review. |
| Payouts need APPROVED | Payouts need Tier 1 or higher. Earlier sales are held, then released. |

### The limit check

- Measured at the moment a seller **accepts** an award or order line: the sum of
  their accepted order value over the last 30 days, plus this one, must stay
  within the monthly limit, and this one must stay within the single-order limit.
- Orders already accepted always carry on.
- A seller at the limit cannot accept a new one that would exceed it. They see
  the amount left, a warning at 80%, and exactly what to submit to move up.
- Exactly which event counts as "accepted" (award acceptance versus order
  creation) is to be confirmed from the pool engine code in the plan.

### Screens

- **Seller:** a "Verification level" card (current tier, what unlocks next, what is
  needed) replacing the all-or-nothing KYC page wording; a limit meter on the
  dashboard; a "held until Tier 1" note on Payouts.
- **Admin:** tier shown in the sellers list and verification queue; actions to
  grant or lower a tier with a reason; settings for the limits.
- **Buyer:** no change at launch. A visible trust badge per tier is an optional
  later choice.

### Existing sellers

Backfill: `kycStatus = APPROVED` becomes Tier 2; everyone else starts at Tier 0
and moves up when the checks above pass. The four demo sellers on `.example`
addresses stay as they are (they are test accounts).

### Copy and docs to update

`docs/seller-terms-draft.md` (section 2), the seller and go-live checklists in
`lib/onboarding/`, and the seller sign-up and KYC wording. Follow the type and
copy standard, and never promise refunds in copy.

## Risks

- **Buyer money exposure:** buyers pay before delivery. A Tier 0 seller who does
  not deliver becomes a BuildersPool problem, since BuildersPool sources unfilled
  lines. The Tier 0 limits and held payouts are the control. The founder should
  confirm the Tier 0 limit is an amount BuildersPool can absorb.
- **Sensitive data:** NIN and BVN are personal data under the Nigeria Data
  Protection Act. Store the minimum, restrict who can see it, and have a lawyer
  confirm the handling and retention.
- **Not legal advice:** the Tier 2 document list came from vendor and blog
  sources. A lawyer must confirm it, including whether SCUML applies to building
  materials dealers.

## Open items for the founder

1. Are the suggested limits right, or which numbers change?
2. Is Tier 0 allowed to sell at all before its phone number is confirmed? (Planned: yes.)
3. NIN/BVN check: use a provider (cost per check) or admin review at first?
4. Should buyers ever see a verification badge?

## Testing approach

- Unit tests for the tier rules and the limit calculation (boundaries: exactly at
  the limit, one naira over, rolling window edge, override, suspended).
- Walk-through on a throwaway seller: sign up → list → buyer sees it → order at
  the limit → blocked above it → payout held → submit Tier 1 → released.
- Type check, lint and a production build as usual; migration applied before the
  code is pushed.
