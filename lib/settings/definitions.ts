// Every admin-editable platform setting, with its default. A key with no row
// in AdminSetting uses `default`, so these values apply on a fresh database.
// Defaults follow the BuildersPool Transfer File (section 4/5): change them
// here only if that file changes; admins change live values in Admin > Settings.
export type SettingType = 'time' | 'int' | 'percent' | 'bool' | 'text';

export interface SettingDefinition {
  key: string;
  label: string;
  group: SettingGroupId;
  type: SettingType;
  default: string | number | boolean;
  help?: string;
  min?: number;
  max?: number;
}

export type SettingGroupId = 'cycle' | 'sheets' | 'scoring' | 'pool' | 'fees' | 'money' | 'accounts' | 'delivery' | 'notifications' | 'tiers';

export const SETTING_GROUPS: { id: SettingGroupId; title: string; description: string }[] = [
  {
    id: 'cycle',
    title: 'Pool & Save daily cycle',
    description: 'Times are Africa/Lagos. Each must come after the one before it.',
  },
  {
    id: 'sheets',
    title: 'Category sheets (new pooling engine)',
    description:
      'Orders pool by category and delivery zone. Times are Africa/Lagos. Bids close plus three accept windows must equal the final result time.',
  },
  {
    id: 'scoring',
    title: 'Bid scoring weights',
    description: 'How each bid is scored. The six weights must add up to 100.',
  },
  { id: 'pool', title: 'Pool rules', description: 'Limits on who can win and what counts as a valid pool.' },
  { id: 'fees', title: 'Fees and savings split', description: 'BuildersPool income lines.' },
  { id: 'money', title: 'Money movement', description: 'Switches for payouts and wallet withdrawals.' },
  { id: 'accounts', title: 'Seller accounts', description: 'Onboarding and document rules.' },
  {
    id: 'delivery',
    title: 'Delivery pricing',
    description: 'Fee from load, vehicle and distance. Vehicle rates and item weights are set under Delivery pricing in the admin menu.',
  },
  {
    id: 'tiers',
    title: 'Seller verification tiers',
    description: 'What a seller may accept in any 30 days, by verification level. Amounts are whole naira. Tier 3 limits are set per seller.',
  },
  {
    id: 'notifications',
    title: 'Alerts by text message',
    description: 'Email and in-app alerts are always on. Text messages cost money for every message, so only key events use them, and each person can turn them off.',
  },
];

export const SETTING_DEFINITIONS: SettingDefinition[] = [
  { key: 'cycle.poolCloseTime', label: 'Pool closes (demand frozen, RFQs issued)', group: 'cycle', type: 'time', default: '17:00' },
  { key: 'cycle.bidCloseTime', label: 'Blind bidding closes (scoring and award run then)', group: 'cycle', type: 'time', default: '18:00' },
  { key: 'cycle.acceptDeadlineTime', label: 'Unaccepted awards pass to next-ranked bid', group: 'cycle', type: 'time', default: '19:00' },
  { key: 'cycle.fallbackTime', label: 'Final result (unfilled lines marked unsuccessful and refunded)', group: 'cycle', type: 'time', default: '19:50' },

  { key: 'sheets.enabled', label: 'Pool new orders onto category sheets', group: 'sheets', type: 'bool', default: false, help: 'Off: paid pool orders use the older per-material cycles. Leave off until the sheet engine is complete; sheets already open keep running either way.' },
  { key: 'sheets.poolCloseTime', label: 'Pool closes (demand frozen, reference prices fixed)', group: 'sheets', type: 'time', default: '12:00' },
  { key: 'sheets.bidCloseTime', label: 'Bids close (bids checked, awards start)', group: 'sheets', type: 'time', default: '15:00' },
  { key: 'sheets.acceptWindowMinutes', label: 'Minutes each ranked vendor has to accept', group: 'sheets', type: 'int', default: 60, min: 15, max: 240, help: 'Rank 1, then rank 2, then rank 3, one window each.' },
  { key: 'sheets.finalTime', label: 'Final result (unaccepted lines revert or refund)', group: 'sheets', type: 'time', default: '18:00', help: 'Must equal bids close plus three accept windows.' },

  { key: 'scoring.priceWeight', label: 'Landed price (unit + delivery)', group: 'scoring', type: 'int', default: 30, min: 0, max: 100 },
  { key: 'scoring.performanceWeight', label: 'Historical performance', group: 'scoring', type: 'int', default: 20, min: 0, max: 100 },
  { key: 'scoring.capacityWeight', label: 'Quantity and capacity', group: 'scoring', type: 'int', default: 20, min: 0, max: 100 },
  { key: 'scoring.deliveryWeight', label: 'Delivery speed / SLA', group: 'scoring', type: 'int', default: 15, min: 0, max: 100 },
  { key: 'scoring.geographyWeight', label: 'Geographic suitability', group: 'scoring', type: 'int', default: 10, min: 0, max: 100 },
  { key: 'scoring.responsivenessWeight', label: 'Bid responsiveness and completeness', group: 'scoring', type: 'int', default: 5, min: 0, max: 100 },
  { key: 'scoring.newSupplierNeutralScore', label: 'Performance score for new suppliers (out of 100)', group: 'scoring', type: 'int', default: 50, min: 0, max: 100 },
  { key: 'scoring.newSupplierMinOrders', label: 'Completed orders before a supplier is scored on history', group: 'scoring', type: 'int', default: 5, min: 0, max: 100 },

  { key: 'pool.maxWinnersPerCategoryZone', label: 'Maximum winning suppliers per category per zone', group: 'pool', type: 'int', default: 5, min: 1, max: 50 },
  { key: 'pool.minEligibleBidsPerLine', label: 'Minimum eligible bids needed to award a pool line', group: 'pool', type: 'int', default: 1, min: 1, max: 10, help: 'Open decision in the transfer file: 1 or 2.' },

  { key: 'areas.checkoutPickerEnabled', label: 'Checkout: buyers pick their locality and zone', group: 'pool', type: 'bool', default: false, help: 'Turn on once every zone you deliver to has a delivery fee. Off: checkout uses the old region-based delivery charge.' },
  { key: 'direct.acceptWindowHours', label: 'Buy Direct: hours a seller has to accept an order line', group: 'pool', type: 'int', default: 24, min: 1, max: 168, help: 'A line the seller does not accept in time is refunded to the buyer.' },

  { key: 'tiers.enabled', label: 'Use verification tiers', group: 'tiers', type: 'bool', default: false, help: 'Off: a seller must be KYC-approved to sell, as before. On: sellers sell from Tier 0 and limits and payout rules follow their level.' },
  { key: 'tiers.bankLookupEnabled', label: 'Check the bank account name with Paystack when a seller first adds it', group: 'tiers', type: 'bool', default: false, help: 'On: the account holder name comes from Paystack, so a wrong or mismatched account is caught. If Paystack cannot answer, the name the seller typed is saved.' },
  { key: 'tiers.limit.0.monthly', label: 'Tier 0: accepted in 30 days (₦)', group: 'tiers', type: 'int', default: 1000000, min: 0 },
  { key: 'tiers.limit.0.single', label: 'Tier 0: largest single order (₦)', group: 'tiers', type: 'int', default: 500000, min: 0 },
  { key: 'tiers.limit.1.monthly', label: 'Tier 1: accepted in 30 days (₦)', group: 'tiers', type: 'int', default: 10000000, min: 0 },
  { key: 'tiers.limit.1.single', label: 'Tier 1: largest single order (₦)', group: 'tiers', type: 'int', default: 5000000, min: 0 },
  { key: 'tiers.limit.2.monthly', label: 'Tier 2: accepted in 30 days (₦)', group: 'tiers', type: 'int', default: 100000000, min: 0 },
  { key: 'tiers.limit.2.single', label: 'Tier 2: largest single order (₦)', group: 'tiers', type: 'int', default: 30000000, min: 0 },
  { key: 'tiers.warnPercent', label: 'Warn a seller at this share of their limit (%)', group: 'tiers', type: 'percent', default: 80, min: 1, max: 100 },

  { key: 'fees.buyDirectCommissionPct', label: 'Buy Direct commission (%)', group: 'fees', type: 'percent', default: 3, min: 0, max: 100 },
  { key: 'fees.poolSavingsBuyerSharePct', label: "Buyer's share of verified Pool & Save savings (%)", group: 'fees', type: 'percent', default: 50, min: 0, max: 100, help: 'BuildersPool keeps the rest. Any odd kobo goes to the buyer.' },

  { key: 'money.walletWithdrawalsEnabled', label: 'Allow savings-credit withdrawals', group: 'money', type: 'bool', default: false, help: 'Disabled in the MVP; the balance is a "savings credit".' },
  { key: 'money.sellerPayoutsEnabled', label: 'Allow seller payouts', group: 'money', type: 'bool', default: false, help: 'Disabled in the MVP until Paystack is live and reviewed.' },

  { key: 'accounts.termsVersion', label: 'Current seller terms version', group: 'accounts', type: 'text', default: 'v1', help: 'Changing this asks every seller to accept the new terms.' },
  { key: 'delivery.distancePricingEnabled', label: 'Price delivery by load, vehicle and distance', group: 'delivery', type: 'bool', default: false, help: 'Off: checkout keeps the zone or region flat fee. It cannot be turned on until the Delivery pricing page shows every check as ready.' },
  { key: 'delivery.baseFare', label: 'Base fare per trip (naira)', group: 'delivery', type: 'int', default: 3000, min: 0, max: 1000000, help: 'Charged once for every vehicle trip, before the per-kilometre rate.' },
  { key: 'delivery.roundTo', label: 'Round the fee up to the next (naira)', group: 'delivery', type: 'int', default: 50, min: 1, max: 10000 },
  { key: 'notifications.smsEnabled', label: 'Send key alerts by SMS', group: 'notifications', type: 'bool', default: true, help: 'Only sends once an SMS provider key is set on the server. Order paid, order updates, delivery updates, payment reminders, and offers a seller must answer.' },
  { key: 'notifications.whatsappEnabled', label: 'Send key alerts by WhatsApp', group: 'notifications', type: 'bool', default: false, help: 'Leave off until WhatsApp message templates are approved by Meta. Without them most messages are not delivered.' },
  { key: 'accounts.documentExpiryWarnDays', label: 'Warn about expiring documents (days before)', group: 'accounts', type: 'int', default: 30, min: 1, max: 365 },
];

export const SETTING_BY_KEY: Record<string, SettingDefinition> = Object.fromEntries(
  SETTING_DEFINITIONS.map((d) => [d.key, d]),
);
