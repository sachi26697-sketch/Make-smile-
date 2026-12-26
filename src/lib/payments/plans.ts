export const paymentPlanIds = ['1_day', '7_days', '1_month'] as const;
export type PaymentPlanId = (typeof paymentPlanIds)[number];

export type PaymentPlan = {
  id: PaymentPlanId;
  name: string;
  amountPaise: number;
  currency: 'INR';
  durationSeconds: number;
  price: string;
  duration: string;
  featured?: boolean;
};

export const fallbackPaymentPlans: PaymentPlan[] = [
  { id: '1_day', name: '1 Day', amountPaise: 29_900, currency: 'INR', durationSeconds: 86_400, price: '₹299', duration: '24 hours' },
  { id: '7_days', name: '7 Days', amountPaise: 49_900, currency: 'INR', durationSeconds: 604_800, price: '₹499', duration: '168 hours', featured: true },
  { id: '1_month', name: '1 Month', amountPaise: 99_900, currency: 'INR', durationSeconds: 2_592_000, price: '₹999', duration: '30 days' },
];

export function isPaymentPlanId(value: unknown): value is PaymentPlanId {
  return typeof value === 'string' && (paymentPlanIds as readonly string[]).includes(value);
}

export function formatPaymentPrice(amountPaise: number) {
  const amount = amountPaise / 100;
  return `₹${amount.toFixed(amountPaise % 100 === 0 ? 0 : 2)}`;
}

export function formatPaymentDuration(seconds: number) {
  if (seconds === 86_400) return '24 hours';
  if (seconds === 604_800) return '168 hours';
  if (seconds === 2_592_000) return '30 days';
  if (seconds % 3_600 === 0) return `${seconds / 3_600} hours`;
  if (seconds % 86_400 === 0) return `${seconds / 86_400} days`;
  return `${Math.max(1, Math.round(seconds / 60))} minutes`;
}

export function planFromRecord(record: {
  id: string;
  name: string;
  amount_paise: number;
  currency: string;
  duration_seconds: number;
}): PaymentPlan | null {
  if (!isPaymentPlanId(record.id) || record.currency !== 'INR') return null;
  if (!Number.isSafeInteger(record.amount_paise) || record.amount_paise <= 0) return null;
  if (!Number.isSafeInteger(record.duration_seconds) || record.duration_seconds <= 0) return null;
  return {
    id: record.id,
    name: record.name,
    amountPaise: record.amount_paise,
    currency: 'INR',
    durationSeconds: record.duration_seconds,
    price: formatPaymentPrice(record.amount_paise),
    duration: formatPaymentDuration(record.duration_seconds),
    featured: fallbackPaymentPlans.find((plan) => plan.id === record.id)?.featured,
  };
}
