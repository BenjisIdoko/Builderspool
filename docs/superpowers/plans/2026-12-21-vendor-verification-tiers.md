# Vendor Verification Tiers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let any vendor sign up and sell immediately, with sales limits and payout release rising across four verification tiers instead of one approve/reject gate.

**Architecture:** A pure rules module (`lib/verification/tiers.ts`) decides tiers and limits and is unit-tested. A stored `verificationTier` on `SellerProfile` is recalculated by one function whenever a fact changes. Every place that today asks "is `kycStatus` APPROVED?" asks one helper instead. Everything ships dormant behind a `tiers.enabled` admin setting (default off), so the pushed code behaves exactly as today until the founder switches it on.

**Tech Stack:** Next.js 16.5 App Router (server actions), Prisma 6 on Supabase Postgres, TypeScript, `node:test` run through the already-installed `tsx` (no new dependency).

**Spec:** `docs/superpowers/specs/2026-12-21-vendor-verification-tiers-design.md`

## Assumptions (founder approved the design but did not answer the four open questions; these are the defaults)

1. Limits are the spec's suggested numbers, stored as admin settings, so they can change with no release.
2. A Tier 0 seller can sell before the phone number is confirmed by text (the number is only collected).
3. NIN/BVN is confirmed by an admin for now. No paid identity provider. The number is stored in the existing `idType`/`idNumber` fields, exactly as the current KYC form does.
4. Buyers see no verification badge.

## Global Constraints

- Migrations are additive only. Local `.env` points at production: never run `prisma migrate dev`. Write the SQL by hand and apply with `npx prisma migrate deploy` BEFORE pushing the code that uses it.
- Never read `prisma/seed.ts` into a script (importing it runs it against the live database).
- Money amounts in settings are whole naira (`int`). Order values are `Decimal` naira. Ledger amounts elsewhere are kobo: do not mix them.
- Pricing, limits and commission are business-owned: ship the suggested numbers as setting defaults only.
- Copy standard: weights 400/500/600, text 16/14/12px, no eyebrow labels, no sentence that restates the page title, short single-sentence helpers. Never promise a refund in copy.
- Server actions use `safeAction` and `ActionForm` as the existing code does. Dates in Africa/Lagos.
- Before writing any Next.js code, read the relevant guide in `node_modules/next/dist/docs/` (this version differs from older Next.js).
- Done for every task: `npx tsc --noEmit -p .` and `npx eslint .` pass. Commit only when told "push" (project workflow), one commit per task is fine locally.
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A seller exactly at the monthly limit, and one naira over it. Expected: at the limit is allowed, one naira over is refused with the amount left.
2. A seller whose orders accepted 30 days and one second ago. Expected: that order has left the window.
3. A suspended or disabled seller with a high tier. Expected: still cannot bid, accept or be seen by buyers.
4. An existing approved seller on the day tiers switch on. Expected: Tier 2, nothing disappears from the buyer catalogue.
5. A Tier 0 seller whose payout is due. Expected: it stays cleared-for-payment but is not disbursed, with a clear message, and releases after Tier 1.

---

## File Structure

| File | Responsibility |
|---|---|
| `lib/verification/tiers.ts` (new, pure) | Tier names, `earnedTier`, `limitsForTier`, `checkLimit`, `usageLevel`. No imports from the app. |
| `lib/verification/tiers.test.ts` (new) | Unit tests for the above. |
| `lib/verification/sync.ts` (new) | `loadTierFacts`, `recalculateSellerTier`, `setTierManually`, writes `SellerTierEvent`. |
| `lib/verification/access.ts` (new) | `tiersEnabled`, `sellableSellerWhere`, `sellerMaySell`, `assertSellerMaySell`. |
| `lib/verification/usage.ts` (new) | `getAcceptedValueLast30Days`, `assertWithinSellerLimit`, `getSellerLimitStatus`. |
| `lib/verification/payout.ts` (new) | `assertSellerCanBePaid` (Tier 1 or higher). |
| `prisma/schema.prisma`, `prisma/migrations/<ts>_vendor_verification_tiers/migration.sql` | Additive columns, `SellerTierEvent`, backfill. |
| `lib/settings/definitions.ts` | Tier settings and group. |
| Existing gate files (listed per task) | Swap the KYC check for the helpers. |
| Seller and admin screens (listed per task) | Verification level card, limit meter, tier actions. |

---

### Task 1: Pure tier rules and the test harness

**Files:**
- Create: `lib/verification/tiers.ts`, `lib/verification/tiers.test.ts`
- Modify: `package.json` (add `"test": "tsx --test lib/**/*.test.ts"`)

**Interfaces:**
- Produces:
  - `type Tier = 0 | 1 | 2 | 3`
  - `interface TierFacts { emailVerified: boolean; hasPhone: boolean; hasBank: boolean; bankNameMismatch: boolean; identityVerified: boolean; kycApproved: boolean }`
  - `tier0Complete(f: TierFacts): boolean`: email, phone and bank present, and no bank-name mismatch.
  - `earnedTier(f: TierFacts): 0 | 1 | 2`: `kycApproved` gives 2 (also covers existing approved sellers); else `tier0Complete && identityVerified` gives 1; else 0. Tier 3 is never earned automatically.
  - `interface TierLimits { monthly: number | null; single: number | null }` (`null` means no limit)
  - `limitsForTier(tier: Tier, settings: Record<string, string | number | boolean>, override: TierLimits): TierLimits`: reads `tiers.limit.<n>.monthly` and `tiers.limit.<n>.single` for tiers 0–2; Tier 3 uses `override` and is `null` where unset; for tiers 0–2 a non-null `override` field wins.
  - `type LimitCheck = { ok: true; remainingMonthly: number | null } | { ok: false; reason: 'SINGLE' | 'MONTHLY'; limit: number; remaining: number | null }`
  - `checkLimit(i: { limits: TierLimits; acceptedLast30Days: number; thisOrder: number }): LimitCheck`: single is checked first; monthly allows `acceptedLast30Days + thisOrder <= monthly`; `remaining` is `max(0, monthly - acceptedLast30Days)`.
  - `usageLevel(used: number, monthly: number | null, warnPct: number): 'OK' | 'WARN' | 'FULL'`: `FULL` at or above 100%, `WARN` at or above `warnPct`, `null` limit is always `OK`.

- [ ] **Step 1: Add the `test` script and write failing tests** in `lib/verification/tiers.test.ts` (import `node:test`, `node:assert/strict`), named and asserting exactly:
  - `checkLimit allows an order that lands exactly on the monthly limit` (limit 1,000,000, accepted 500,000, order 500,000 → `ok: true`)
  - `checkLimit refuses one naira over and reports the amount left` (accepted 500,000, order 500,001 → `{ ok:false, reason:'MONTHLY', limit:1000000, remaining:500000 }`)
  - `checkLimit refuses a single order above the single cap before checking the month` (single 500,000, order 500,001, accepted 0 → reason `'SINGLE'`)
  - `checkLimit with null limits always allows`
  - `earnedTier gives 2 to an approved seller even with no other facts` (backfill case)
  - `earnedTier gives 0 to a seller with a bank-name mismatch and 0 when email is unverified`
  - `earnedTier gives 1 only when tier 0 is complete and identity verified`
  - `limitsForTier uses the setting defaults for tiers 0-2, ignores nothing for tier 3, and lets a non-null override win`
  - `usageLevel` at 79%, 80%, 99%, 100% with `warnPct` 80 → `OK`, `WARN`, `WARN`, `FULL`; `null` monthly → `OK`.
- [ ] **Step 2: Run** `npm test` → Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the signatures above in `lib/verification/tiers.ts` with plain arithmetic, no I/O.
- [ ] **Step 4: Run** `npm test` → Expected: all pass.
- [ ] **Step 5: Commit** `feat(verification): pure tier and limit rules`.

---

### Task 2: Schema, migration, backfill and settings

**Files:**
- Modify: `prisma/schema.prisma`, `lib/settings/definitions.ts`
- Create: `prisma/migrations/20261221120000_vendor_verification_tiers/migration.sql`

**Interfaces:**
- Produces on `SellerProfile`: `verificationTier Int @default(0)`, `tier0CompletedAt DateTime?`, `tierManual Boolean @default(false)` (true means an admin owns the tier; auto-recalculation leaves it alone), `limitOverrideMonthly Int?`, `limitOverrideSingle Int?`, `identityVerifiedAt DateTime?`, `identitySubmittedAt DateTime?`.
- Produces model `SellerTierEvent { id String @id @default(cuid()); sellerId String; fromTier Int; toTier Int; reason String; actorId String?; createdAt DateTime @default(now()); @@index([sellerId, createdAt]) }` with a relation to `User` on `sellerId`.
- Produces settings (group `tiers`, title "Seller verification tiers"): `tiers.enabled` (bool, default `false`, help: off keeps today's KYC-approval rules), `tiers.limit.0.monthly` 1000000, `tiers.limit.0.single` 500000, `tiers.limit.1.monthly` 10000000, `tiers.limit.1.single` 5000000, `tiers.limit.2.monthly` 100000000, `tiers.limit.2.single` 30000000 (all `int`, min 0, label "Tier N: accepted in 30 days (₦)" / "largest single order (₦)"), `tiers.warnPercent` (percent, default 80, min 1, max 100).

- [ ] **Step 1:** Edit `schema.prisma` with the columns and model above, adding the group id `'tiers'` to `SettingGroupId` and `SETTING_GROUPS`.
- [ ] **Step 2:** Hand-write `migration.sql`: `ALTER TABLE "SellerProfile" ADD COLUMN ...` for each column (all nullable or defaulted), `CREATE TABLE "SellerTierEvent"` with the index and foreign key, then the backfill `UPDATE "SellerProfile" SET "verificationTier" = 2, "tier0CompletedAt" = now() WHERE "kycStatus" = 'APPROVED';` Check the generated SQL against `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script` (read-only) so column names and types match exactly.
- [ ] **Step 3:** Run `npx prisma generate`, `npx tsc --noEmit -p .` → Expected: no errors.
- [ ] **Step 4:** Apply with `npx prisma migrate deploy`. Verify with a read-only SQL count: sellers with `kycStatus='APPROVED'` all have `verificationTier = 2`.
- [ ] **Step 5: Commit** `feat(verification): tier columns, event log and settings`.

---

### Task 3: Tier sync and access helpers

**Files:**
- Create: `lib/verification/sync.ts`, `lib/verification/access.ts`

**Interfaces:**
- Consumes: Task 1 functions; Task 2 columns; `getSetting`, `getSettings` from `lib/settings`.
- Produces in `sync.ts`:
  - `loadTierFacts(sellerId: string): Promise<TierFacts>`: email from `User.emailVerifiedAt`, phone from `User.phone`, bank from `bankName`+`bankAccountNumber`+`bankAccountName` all non-empty, `bankNameMismatch` from `bankNameMatch === 'MISMATCH'`, `identityVerified` from `identityVerifiedAt`, `kycApproved` from `kycStatus === 'APPROVED'`.
  - `recalculateSellerTier(sellerId: string, actorId?: string): Promise<Tier>`: skips if `tierManual`; computes `earnedTier`, sets `tier0CompletedAt` (first time `tier0Complete` is true) and `verificationTier`; when the tier changes writes a `SellerTierEvent` (reason `'automatic'`); returns the current tier.
  - `setTierManually(input: { sellerId: string; tier: Tier; reason: string; actorId: string }): Promise<void>`: sets `verificationTier`, `tierManual: true`, writes an event with the reason; `releaseManualTier(sellerId, actorId)` clears `tierManual` and recalculates.
- Produces in `access.ts`:
  - `tiersEnabled(): Promise<boolean>` (reads `tiers.enabled`)
  - `sellableSellerWhere(): Promise<Prisma.UserWhereInput>`: tiers on → `{ disabledAt: null, sellerProfile: { is: { suspendedAt: null, kycStatus: { not: 'SUSPENDED' }, tier0CompletedAt: { not: null } } } }`; tiers off → today's `{ disabledAt: null, sellerProfile: { is: { kycStatus: 'APPROVED', suspendedAt: null } } }`.
  - `sellerMaySell(sellerId: string): Promise<{ ok: true } | { ok: false; message: string }>`: same rules for one seller; messages: suspended → "Your account is suspended, so you cannot bid. Contact BuildersPool support."; incomplete → "Add your phone number and bank account to start selling." (tiers on); not approved → "Your account must pass KYC review before you can bid." (tiers off). `assertSellerMaySell` throws the message.

- [ ] **Step 1:** Implement `access.ts` and `sync.ts` to the signatures above, reusing the Prisma `where` shapes already in `lib/queries/offers.ts`.
- [ ] **Step 2:** Type check and lint. Expected: pass.
- [ ] **Step 3: Commit** `feat(verification): tier sync and seller access helpers`.

---

### Task 4: Swap every KYC gate for the helpers

**Files (modify):** `lib/queries/offers.ts:11` (turn the `PICKABLE_LISTING` constant into an async `getPickableListingWhere()` and update its importers), `lib/queries/checkoutAreas.ts:31`, `lib/cart/store.ts:19-32`, `lib/sheets/notify.ts:36`, `lib/bidding/fallback.ts:100`, `lib/onboarding/goLive.ts:123`, `lib/sheets/access.ts:15-22`, `lib/bidding/award.ts:84` with `lib/bidding/scoring.ts:70,78` (pass a `sellable: boolean` computed by `sellerMaySell` instead of the `kycStatus` string), `app/seller/actions.ts:135` (`submitBid`) and `:212` (`acceptAllocation`), `lib/onboarding/seller.ts`.

**Interfaces:**
- Consumes: `sellableSellerWhere`, `sellerMaySell`, `assertSellerMaySell` from Task 3.
- Produces: no new names; each site behaves as today while `tiers.enabled` is false.

- [ ] **Step 1:** Find every remaining check with `grep -rn "KycStatus.APPROVED\|=== 'APPROVED'\|kycStatus: 'APPROVED'" lib app` and list the sites not named above. Leave display-only uses (admin counts, badges).
- [ ] **Step 2:** Replace each gate with the helper. `getSheetAccess` keeps its category and zone checks and calls `sellerMaySell` for the account part.
- [ ] **Step 3:** With `tiers.enabled` false, check nothing changed: `npx tsc --noEmit -p .`, `npx eslint .`, `npx next build`.
- [ ] **Step 4:** In a local dev run, confirm the buyer home page still lists the same products as production (listings only from approved sellers).
- [ ] **Step 5: Commit** `refactor(verification): one helper for who may sell`.

---

### Task 5: Listings go live without approval

**Files (modify):** `app/seller/(dashboard)/listings/actions.ts:43,73,131-137`, `app/seller/(dashboard)/listings/page.tsx:25-27`, `lib/listings/applyChecks.ts`, and the call that runs on KYC approval in `app/admin/(dashboard)/users/actions.ts`.

**Interfaces:**
- Consumes: `sellerMaySell` (replaces `profile.kycStatus === APPROVED` where the code decides draft versus active).
- Produces: `publishDraftListingsForSeller(sellerId)` is also called by `recalculateSellerTier` when `tier0CompletedAt` is first set.

- [ ] **Step 1:** Replace the `verified` booleans with `(await sellerMaySell(id)).ok`. Listings that pass the existing checks go ACTIVE.
- [ ] **Step 2:** Call `publishDraftListingsForSeller` from the first-time Tier 0 completion in `recalculateSellerTier` (import without a cycle: pass it in, or call from the actions that trigger recalculation).
- [ ] **Step 3:** Verify with tiers off: unchanged. Type check, lint.
- [ ] **Step 4: Commit** `feat(verification): listings publish once a seller may sell`.

---

### Task 6: Collect phone and first bank details (Tier 0)

**Files:**
- Modify: `app/seller/actions.ts` (`signUpSeller`, add a `phone` field), `app/seller/signup/page.tsx` (matching field), `app/seller/(dashboard)/settings/page.tsx` (phone and bank card for existing sellers), `app/seller/(dashboard)/kyc/bank-actions.ts:42`
- Create: `app/seller/(dashboard)/settings/bank-first-actions.ts`

**Interfaces:**
- Produces: `saveSellerPhoneAction(formData)` and `saveFirstBankDetailsAction(formData)`, both wrapped in `safeAction`. The bank action accepts bank name, a 10-digit account number and account name, writes `bankNameMatch` using `lib/kyc/nameMatch.ts` against the business name, and refuses if bank details already exist (changes stay on the OTP and ops-review path). Both call `recalculateSellerTier(sellerId)`.
- `bank-actions.ts:42`: change `profile.kycStatus !== APPROVED` to "bank details already exist" (any tier may start a change request; the OTP and ops review stay).

- [ ] **Step 1:** Add Nigerian phone validation (reuse any existing helper, else `^(\+234|0)\d{10}$` after stripping spaces) and the signup field.
- [ ] **Step 2:** Implement the two actions and the Settings cards, following the file's existing `ActionForm` pattern and copy standard.
- [ ] **Step 3:** Throwaway browser check on a test seller: signup with a phone, first bank save succeeds, second direct save is refused with "Use Change bank details."
- [ ] **Step 4: Commit** `feat(verification): phone and first bank details for Tier 0`.

---

### Task 7: Tier 1 identity (NIN or BVN)

**Files:**
- Create: `app/seller/(dashboard)/kyc/identity-actions.ts`
- Modify: `app/seller/(dashboard)/kyc/page.tsx`, `app/admin/(dashboard)/users/actions.ts`, `components/admin/seller-kyc-review.tsx`

**Interfaces:**
- Produces: `submitIdentityAction(formData)` (type `NIN` or `BVN`, 11 digits each; saves `idType`, `idNumber`, `identitySubmittedAt`), `confirmIdentityAction(userId)` and `rejectIdentityAction(userId, reason)` (admin only; confirm sets `identityVerifiedAt` then calls `recalculateSellerTier`; reject clears the submission and notifies the seller).

- [ ] **Step 1:** Implement the actions with the same admin-role check the neighbouring KYC actions use, plus an audit entry via `recordAudit`.
- [ ] **Step 2:** Seller KYC page shows a "Tier 1" section; admin review shows pending identity checks with the number visible only on that admin screen.
- [ ] **Step 3:** Type check, lint, throwaway walkthrough: submit, admin confirm, seller shows Tier 1.
- [ ] **Step 4: Commit** `feat(verification): Tier 1 identity submission and admin confirmation`.

---

### Task 8: Tier 2 and Tier 3 from existing flows

**Files (modify):** `app/admin/(dashboard)/users/actions.ts` (approve, suspend, reinstate), `lib/auth/emailVerification.ts` (after marking verified), the existing KYC submit in `app/seller/(dashboard)/kyc/actions.ts`.
**Create:** `app/admin/(dashboard)/users/tier-actions.ts` with `setSellerTierAction(formData)` (tier, reason required) and `releaseSellerTierAction(userId)`.

**Interfaces:**
- Consumes: `recalculateSellerTier`, `setTierManually`, `releaseManualTier`.
- Produces: approving KYC calls `recalculateSellerTier` (approved gives Tier 2); email verification and the Task 6 saves call it too. Suspension keeps its current meaning and does not change the tier.

- [ ] **Step 1:** Add the `recalculateSellerTier` calls after each existing write (inside the same server action, after the database write succeeds).
- [ ] **Step 2:** Implement the two admin tier actions with an audit record each.
- [ ] **Step 3:** Verify: approving a test seller moves them to Tier 2 and writes one `SellerTierEvent`.
- [ ] **Step 4: Commit** `feat(verification): Tier 2 and manual Tier 3 control`.

---

### Task 9: Sales limits at the moment of acceptance

**Files:**
- Create: `lib/verification/usage.ts`
- Modify: `app/seller/actions.ts` (`acceptAllocation`), `lib/direct/index.ts` (`acceptDirect`), `lib/sheets/award.ts` (`acceptSheetAward`)

**Interfaces:**
- Consumes: `checkLimit`, `limitsForTier`, `tiersEnabled`.
- Produces:
  - `getAcceptedValueLast30Days(sellerId: string, now?: Date): Promise<number>`: sums three sources over the last 30 days: `DirectFulfilment` (`quantity × unitPrice` where `acceptedAt` is set), `Allocation` (`referenceValue` where status is CONFIRMED and `acceptedAt` is set), `SheetAward` (the sheet bid's `totalAmount` where status is ACCEPTED, using `respondedAt`). Rolling window: `acceptedAt > now − 30 days`.
  - `assertWithinSellerLimit(sellerId: string, orderValue: number): Promise<void>`: no-op when tiers are off; otherwise loads the tier, limits and usage and throws "This order is above your limit. You have ₦X left this month. Add more verification to raise it." (single-order wording: "The largest single order for your level is ₦Y.").
  - `getSellerLimitStatus(sellerId: string): Promise<{ tier: Tier; limits: TierLimits; used: number; level: 'OK' | 'WARN' | 'FULL' }>` for the screens.
- The check runs before the compare-and-swap write in each of the three accept functions. Orders already accepted are never touched.

- [ ] **Step 1:** Add a test in `lib/verification/tiers.test.ts` named `a 30-day window excludes an order accepted 30 days and one second ago` against a small exported pure helper `isInWindow(acceptedAt: Date, now: Date): boolean`, then implement it and use it in `usage.ts`.
- [ ] **Step 2:** Implement `usage.ts` and call `assertWithinSellerLimit` in the three accept paths. Direct and sheet paths return their existing `{ ok:false, error }` shape rather than throwing.
- [ ] **Step 3:** Walkthrough with tiers on in a local dev run on a test seller at Tier 0: an order of ₦500,000 accepts, ₦500,001 is refused with the single-order message, and a second ₦600,000 order is refused with the monthly message.
- [ ] **Step 4: Commit** `feat(verification): enforce sales limits when a seller accepts`.

---

### Task 10: Hold payouts until Tier 1

**Files:**
- Create: `lib/verification/payout.ts`
- Modify: `lib/direct/index.ts` (`disburseDirectPayout`), `lib/sheets/fulfil.ts` (the disburse at the line that sets `PayoutStatus.PAID`), `lib/fulfillment/payouts.ts`, `app/seller/(dashboard)/payouts/page.tsx`

**Interfaces:**
- Produces: `assertSellerCanBePaid(sellerId: string): Promise<void>`: no-op when tiers are off; otherwise throws "This seller has not reached Tier 1, so payment is held." when `verificationTier < 1`. Called next to each existing `assertNoBankChangeUnderReview(...)`.
- The payouts page shows, for a Tier 0 seller, one line under the cards: "Payments are held until you add your NIN or BVN." with a link to the verification page.

- [ ] **Step 1:** Implement and call at the three disbursement sites, immediately after `assertNoBankChangeUnderReview`.
- [ ] **Step 2:** Verify: a PROCESSED payout for a Tier 0 test seller is refused with the message; after identity is confirmed it disburses (with the payout switch on in a test database only; never flip `money.sellerPayoutsEnabled` in production).
- [ ] **Step 3: Commit** `feat(verification): hold payouts until Tier 1`.

---

### Task 11: Seller screens

**Files (modify):** `app/seller/(dashboard)/kyc/page.tsx`, `app/seller/(dashboard)/page.tsx`, `app/seller/(dashboard)/layout.tsx`, `components/seller/seller-sidebar.tsx`, `app/seller/(dashboard)/settings/page.tsx`, `lib/onboarding/seller.ts`, `lib/statusColors.ts` (add `tierTone`).
**Create:** `components/seller/verification-level-card.tsx`, `components/seller/limit-meter.tsx`

**Interfaces:**
- Consumes: `getSellerLimitStatus`, `loadTierFacts`.
- Produces: `VerificationLevelCard({ tier, facts, nextTierNeeds })` (current level, what unlocks next, what is missing); `LimitMeter({ used, limit, level })` on the dashboard with the 80% warning wording "You have used 80% of this month's limit. Add more verification to raise it."; sidebar and layout badges show the tier instead of the KYC state when tiers are on; the onboarding checklist asks for phone, bank, identity in that order.

- [ ] **Step 1:** Build the two components to the design system (tokens, 16/14/12 text, weights 400/500/600).
- [ ] **Step 2:** Wire them into the pages; keep the existing KYC form for Tier 2 under the card.
- [ ] **Step 3:** Browser check at phone and desktop width on a test seller at each tier, including the 80% and 100% meter states (seed by setting a low test limit in a local setting, not production).
- [ ] **Step 4: Commit** `feat(verification): seller verification level and limit screens`.

---

### Task 12: Admin screens and settings group

**Files (modify):** `components/admin/seller-directory-row.tsx`, `components/admin/seller-directory-table.tsx`, `lib/queries/adminSellers.ts`, `lib/queries/adminVerification.ts`, `app/admin/(dashboard)/verification/page.tsx`, `components/admin/seller-kyc-review.tsx`, the settings page that renders `SETTING_GROUPS` (it should pick the new group up from `definitions.ts` without changes; confirm).

**Interfaces:**
- Consumes: `setSellerTierAction`, `releaseSellerTierAction` (Task 8).
- Produces: a "Level" column and filter in the seller directory; a "Verification level" panel in the review screen with the facts list, the tier history from `SellerTierEvent`, a set-level form (reason required) and a "Return to automatic" button; the verification queue lists pending identity checks and pending KYC together.

- [ ] **Step 1:** Add the column, panel and queue changes.
- [ ] **Step 2:** Browser check on the admin pages with a test seller: set Tier 3, lower to 1, return to automatic, read the history.
- [ ] **Step 3: Commit** `feat(verification): admin tier controls and history`.

---

### Task 13: Terms, checklists and the switch-on runbook

**Files (modify):** `docs/seller-terms-draft.md` (section 2), `lib/onboarding/goLive.ts` (add a "Tiers switched on" go-live item), `docs/handoff-antigravity.md` (short section).
**Create:** `docs/verification-tiers-runbook.md`

**Interfaces:**
- The runbook lists, in order: apply the migration; push; confirm Task 4 changed nothing with tiers off; set the limits in Admin; check each existing seller's tier; switch `tiers.enabled` on during a quiet hour; watch the buyer catalogue count before and after; how to switch it back off.

- [ ] **Step 1:** Update the terms section to describe tiers, limits and held payouts in plain words, with no refund promise, and mark it for the lawyer's review.
- [ ] **Step 2:** Write the runbook and the go-live item.
- [ ] **Step 3: Commit** `docs(verification): terms, go-live item and runbook`.

---

### Task 14: Bank-name lookup (optional, dormant)

**Files:**
- Create: `lib/payments/resolveAccount.ts`
- Modify: `lib/settings/definitions.ts` (`tiers.bankLookupEnabled`, bool, default false), `app/seller/(dashboard)/settings/bank-first-actions.ts`

**Interfaces:**
- Produces: `resolveBankAccount(input: { bankCode: string; accountNumber: string }): Promise<{ ok: true; accountName: string } | { ok: false; error: string }>` calling Paystack `GET /bank/resolve` with the existing secret key from `lib/payments/paystack.ts`. When `tiers.bankLookupEnabled` is on, the first bank save fills `bankAccountName` from the lookup and sets `bankNameMatch`; on a lookup failure it saves as typed and records no match (never blocks a seller on a provider outage).

- [ ] **Step 1:** Implement with a 8-second timeout and no logging of the account number.
- [ ] **Step 2:** Verify against Paystack test mode with a documented test account. If test mode cannot resolve accounts, leave the switch off and say so in the runbook.
- [ ] **Step 3: Commit** `feat(verification): optional bank-name lookup`.

---

## Self-review

- **Spec coverage:** tiers and requirements (Tasks 1, 3, 6, 7, 8); payouts held until Tier 1 (10); limits as settings (2, 9); stored tier with history, manual Tier 3 and lowering (2, 3, 8, 12); behaviour table (4, 5, 6); existing sellers become Tier 2 (2); seller and admin screens (11, 12); terms and checklists (13); bank lookup (14); buyer badge deliberately absent (assumption 4).
- **Types:** `Tier`, `TierFacts`, `TierLimits`, `LimitCheck` are defined once in Task 1 and used unchanged in Tasks 3, 9 and 11. `recalculateSellerTier(sellerId, actorId?)` is the single name used in Tasks 5, 6, 7 and 8.
- **Proportion:** only the pure rules are unit-tested (the project has no test setup, and the rules are where a mistake costs money); screens and gates are checked by type check, lint, build and a walkthrough on a throwaway seller.
- **Known soft spots:** the exact `SheetAward` bid value field is the sheet bid's `totalAmount` per the schema comment; confirm the field name while doing Task 9. NIN/BVN is stored in the existing plain `idNumber` field, as today. Masking or encryption is a follow-up for the lawyer's review.
