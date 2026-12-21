# Handoff: Builders Pool (for Antigravity)

Written 30 November 2026. Read this first, then `AGENTS.md`, `DESIGN.md` and `docs/decisions.md`.

## The project

Builders Pool is a construction-materials marketplace for Abuja. Buyers can **Buy Direct** from a seller's listing. They can also **Pool & Save**: orders are pooled, suppliers bid, and half the saving goes back to the buyer as credit. Since 26 November, BuildersPool fills every order, so unfilled lines go to an ops sourcing queue instead of being refunded.

| | |
|---|---|
| Live site | **https://builderspool.ng** (www redirects here). builderspool.vercel.app still works. |
| Repo | GitHub `BenjisIdoko/Builderspool`, branch `main`. Every push to main deploys to production. |
| Hosting | Vercel project `builderspool`, team `benjisidokos-projects`, region dub1 |
| Database | Supabase Postgres, project ref `ielcpuuxeyheibodahww`. Local `.env` points at the **production** database, so there is no separate dev database. |
| Stack | Next.js 16 (App Router; APIs differ from older versions, so read `node_modules/next/dist/docs/` before writing Next code), Prisma, Tailwind, Paystack, Resend (email), Termii (SMS) |

**Never touch these:** the other Supabase project (CNG-Connect), and the other Vercel projects (easyget, cng-connect, ttcushafa and the rest). Only the `builderspool` project is in scope.

## How the owner works

1. The owner gives a short instruction.
2. You change the code, then run `npx tsc --noEmit -p .` and `npx eslint`.
3. Check the change in a browser. For pages that need a login, use a throwaway `app/zz-*-preview` route and delete it afterwards.
4. Report what changed (Before/After tables work well), then **wait for "push"**. Never commit or push unasked.
5. "Push" means: commit to `main` and push.
6. **Migrations:** additive only. Write `prisma/migrations/<timestamp>_<name>/migration.sql`. Apply it with `npx prisma migrate deploy` **before** pushing the code that uses it, because production reads the new columns straight away.

**Code conventions to reuse:**
- Server actions go through `safeAction` (`lib/actions/safe.ts`). Forms use `ActionForm` (`components/ui/action-form.tsx`).
- Dates are shown in Lagos time with `formatLagosDate` / `formatLagosDateTime` (`lib/format.ts`).
- Status wording lives in `lib/labels.ts`.
- **Copy and type standard** (owner's firm preference):
  - Font weights: 400, 500 and 600 only.
  - Text sizes: 16px body, 14px secondary, 12px only for meta. Nothing smaller.
  - No eyebrow labels above headings, and no intro line that repeats the page title.
  - Short, scannable copy.
- **Pricing, commission and fee numbers belong to the business.** Never invent or change them.
- **Never promise refunds in copy.** BuildersPool sources unfilled lines instead.

## Status: what's done

- All 41 migrations are applied to production, and the schema is up to date.
- **Pool engine** (slices A–D: sheets, bids, three-rank award, fulfilment, savings) is built and dry-run tested on production. It is still **off** (`sheets.enabled` is off in Admin › Settings).
- A per-minute Supabase `pg_cron` job called `pool-tick` calls `https://builderspool.vercel.app/api/pool/tick`. That address still works, so the job keeps running.
- **Ops sourcing queue** (`/admin/sourcing`, `lib/sourcing/index.ts`): the latest commit, 7e8bdfe.
- **Payments:** Paystack is in **TEST** mode. The secret key is on Vercel and in the local `.env`; don't repeat it in chat or commit it. Credo is built but stays **off** (decision: launch on Paystack only).
- **Notifications:** in-app, email and SMS for key events, each with an opt-out. WhatsApp is off.
- **Distance-based delivery pricing** is built but dormant. It needs per-km rates from the business and a Google Maps key.
- **Domain:** moved to `builderspool.ng` on 28–30 November.
  - The nameservers are Vercel's, and Vercel DNS holds the zone.
  - The HTTPS certificate was issued and renews automatically.
  - Production env vars `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_APP_URL` are set to `https://builderspool.ng`, and production was redeployed and checked.

## Open: the owner must do these

1. **Paystack webhook:** in the Paystack dashboard, change it to `https://builderspool.ng/api/webhooks/payment`. Then run one test payment on builderspool.ng (Card, Success) and check the order becomes paid.
2. **Supabase Auth URL configuration:**
   - Set the Site URL to `https://builderspool.ng`.
   - Add the redirect URLs `https://builderspool.ng/**` and `https://www.builderspool.ng/**`.
   - Keep the vercel.app entries.
3. **Sender and footer email:** not chosen yet (for example `info@builderspool.ng`). Once it's chosen:
   - Add `builderspool.ng` as a domain in Resend.
   - Add Resend's DNS records in Vercel DNS (team Domains › builderspool.ng).
   - Set `RESEND_FROM_EMAIL` on Vercel and update the footer.
   - Until then, emails such as the bank-change OTP only reach the Resend account owner.
4. **builderspool.com.ng:** still attached to the project and shows "Invalid Configuration". Ask whether to remove it.
5. **Tax/VAT on payments:** asked but not answered. Is VAT added on top or already included in prices? Does it apply to delivery? Don't build this until the owner answers.

## Open: business decisions (don't decide these yourself)

- Buy Direct commission is not decided; 3% stays for testing.
- Delivery per-km rates, vehicle capacities, station coordinates, and a Google Maps Platform key are all still needed.
- Pool engine go-live comes after one supervised test day. That needs 2+ vendors with approved categories, zone coverage and live listings.
- Seller payouts stay off until Paystack is live (live keys need business verification).
- Termii SMS sender ID and keys are not set on Vercel.
- Seller terms: draft in `docs/seller-terms-draft.md`, not published.

## Seller verification tiers (built, switched off)

Sellers sell from Tier 0 (email, phone, bank); Tier 1 is NIN/BVN, Tier 2 is CAC/Tax ID documents, Tier 3 is set by hand. Limits are admin settings, payouts are held below Tier 1. Everything is behind the `tiers.enabled` setting (default off). Design: `docs/superpowers/specs/2026-12-21-vendor-verification-tiers-design.md`. Plan: `docs/superpowers/plans/2026-12-21-vendor-verification-tiers.md`. To switch it on, follow `docs/verification-tiers-runbook.md`. Run the rule tests with `npm test`.

## Optional clean-up

- The `pool-tick` cron can be pointed at `https://builderspool.ng/api/pool/tick`. Check it with `select status, return_message from cron.job_run_details order by start_time desc limit 5;`
- Planned handover: move GitHub to the `builderspool` account and Vercel to the project's own team. The env vars to copy are listed in `docs/go-live-services.md` and the account-migration notes. Sensitive values can't be read back from Vercel; take them from the local `.env`.

## Useful docs in the repo

| File | What it covers |
|---|---|
| `docs/decisions.md` | Every founder decision (D1–D38) and its effect |
| `docs/user-journeys.md` | Buyer, seller and ops journeys, plus known gaps |
| `docs/PRD-QA.md` | Requirements and QA checklist |
| `docs/floot-port-notes.md` | Pool & Save rules (sections 1b and 1c) |
| `docs/go-live-services.md` | Third-party services and costs |
| `DESIGN.md` | Colours, type and component rules |
