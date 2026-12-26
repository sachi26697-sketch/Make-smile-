import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button-link';
import { Icon } from '@/components/ui/icon';
import { getPublicPaymentPlans } from '@/server/payments/catalog';
import { getPublicTemplateBySlug } from '@/server/template-catalog';
import { getCurrentUser } from '@/server/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Editing plans', description: 'Choose one-time MAKE SMILE editing access.' };

type PricingPageProps = { searchParams: Promise<{ template?: string; plan?: string }> };

export default async function PricingPage({ searchParams }: PricingPageProps) {
  const { template: templateSlug, plan: selectedPlan } = await searchParams;
  const [plans, { user }, template] = await Promise.all([
    getPublicPaymentPlans(), getCurrentUser(), templateSlug ? getPublicTemplateBySlug(templateSlug) : Promise.resolve(null),
  ]);
  return (
    <div className="pricing-page">
      <div className="site-container pricing-page-heading">
        <Link href={template ? `/templates/${template.slug}` : '/#pricing'} className="back-link"><Icon name="arrow-right" /> Back to plan preview</Link>
        <p className="eyebrow">One-time editing access</p>
        <h1>A little time to make it yours.</h1>
        <p>{template ? <>You’re exploring <strong>{template.name}</strong>. Choose the plan that fits your occasion.</> : 'Choose the amount of editing time that feels right for your occasion.'}</p>
      </div>
      <div className="site-container pricing-grid pricing-page-grid">
        {plans.map((plan) => {
          const destination = `/dashboard/checkout?${new URLSearchParams({ ...(template ? { template: template.slug } : {}), plan: plan.id }).toString()}`;
          const href = user ? destination : `/signup?${new URLSearchParams({ ...(plan ? { plan: plan.id } : {}), ...(template ? { template: template.slug } : {}) }).toString()}`;
          return (
            <article key={plan.id} className={`price-card ${plan.featured || selectedPlan === plan.id ? 'price-card-featured' : ''}`}>
              {plan.featured ? <span className="price-ribbon">Most loved</span> : null}
              <p className="price-name">{plan.name}</p><div className="price-amount">{plan.price}<span>/ one-time</span></div><p className="price-duration"><Icon name="clock" />{plan.duration} of editing access</p><p>Personalize a private draft, then publish while your verified access is active.</p>
              <ButtonLink href={href} variant={plan.featured ? 'primary' : 'secondary'} icon="arrow-right">{user ? 'Continue to checkout' : 'Sign up to begin'}</ButtonLink>
            </article>
          );
        })}
      </div>
      <div className="site-container pricing-page-note"><Icon name="shield" /><p>Creating an account does not unlock editing; future access requires verified payment. Select a template, authenticate, and choose a plan. Razorpay checkout is server-created; editing access starts only after signature, captured-payment, and webhook-safe verification.</p></div>
    </div>
  );
}
