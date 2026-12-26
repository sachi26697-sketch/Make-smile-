import { fallbackPaymentPlans, planFromRecord, type PaymentPlan } from '@/lib/payments/plans';
import { createSupabaseServerClient } from '@/server/supabase/server';

/** The database is authoritative at order creation; this fallback only keeps
 * public plan previews usable when Supabase is not configured. */
export async function getPublicPaymentPlans(): Promise<PaymentPlan[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return fallbackPaymentPlans;
  const { data, error } = await supabase
    .from('plans')
    .select('id, name, amount_paise, currency, duration_seconds')
    .eq('active', true)
    .order('amount_paise', { ascending: true });
  if (error || !data?.length) return fallbackPaymentPlans;
  const plans = data.map(planFromRecord).filter((plan): plan is PaymentPlan => Boolean(plan));
  return plans.length ? plans : fallbackPaymentPlans;
}
