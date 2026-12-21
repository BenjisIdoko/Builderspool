import { tier0Complete, type Tier, type TierFacts } from './tiers';

// What a seller still has to do for their next step up, in plain words, in the order to do it.
export function nextLevelNeeds(tier: Tier, facts: TierFacts): { goal: string; missing: string[] } | null {
  if (tier === 3) return null;
  if (tier === 0 && !tier0Complete(facts)) {
    const missing: string[] = [];
    if (!facts.emailVerified) missing.push('Confirm your email');
    if (!facts.hasPhone) missing.push('Add your phone number');
    if (!facts.hasBank) missing.push('Add your bank account');
    if (facts.bankNameMismatch) missing.push('Fix your bank account name');
    return { goal: 'Start selling', missing };
  }
  if (tier === 0) return { goal: 'Reach Tier 1', missing: ['Add your NIN or BVN'] };
  if (tier === 1) return { goal: 'Reach Tier 2', missing: ['Submit your business documents (CAC, Tax ID)'] };
  return { goal: 'Reach Tier 3', missing: ['Ask BuildersPool about a site visit'] };
}
