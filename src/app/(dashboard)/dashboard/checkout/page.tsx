import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { CheckoutPanel, type CheckoutProject } from '@/components/payments/checkout-panel';
import { isPaymentPlanId } from '@/lib/payments/plans';
import { getPublicPaymentPlans } from '@/server/payments/catalog';
import { getPublicTemplateBySlug, getPublicTemplateCatalog } from '@/server/template-catalog';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { requireUser } from '@/server/authz';

export const metadata: Metadata = { title: 'Choose editing access', robots: { index: false, follow: false } };
type PageProps = { searchParams: Promise<{ template?: string; plan?: string }> };
type CheckoutProjectRow = { id: string; title: string; status: string; template: { slug: string } | { slug: string }[] | null };

export default async function CheckoutPage({ searchParams }: PageProps) {
  const { template: templateSlug, plan } = await searchParams;
  const destination = `/dashboard/checkout?${new URLSearchParams({ ...(templateSlug ? { template: templateSlug } : {}), ...(plan ? { plan } : {}) }).toString()}`;
  const user = await requireUser().catch(() => null);
  if (!user) redirect(`/login?next=${encodeURIComponent(destination)}`);
  const catalog = await getPublicTemplateCatalog();
  const template = templateSlug
    ? await getPublicTemplateBySlug(templateSlug)
    : catalog.templates[0] ? await getPublicTemplateBySlug(catalog.templates[0].slug) : null;
  if (!template) notFound();
  const initialPlan = isPaymentPlanId(plan) ? plan : '7_days';
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/login?next=${encodeURIComponent(destination)}`);
  const { data, error } = await supabase
    .from('user_projects')
    .select('id, title, status, template:templates(slug)')
    .eq('owner_id', user.id)
    .order('updated_at', { ascending: false });
  if (error) notFound();
  const projects: CheckoutProject[] = ((data ?? []) as unknown as CheckoutProjectRow[]).map((project) => ({
    id: project.id,
    title: project.title,
    status: project.status,
    templateSlug: Array.isArray(project.template) ? project.template[0]?.slug : project.template?.slug,
  }));
  const plans = await getPublicPaymentPlans();
  return (
    <main className="dashboard-page checkout-page">
      <div className="site-container checkout-container">
        <p className="eyebrow">Verified one-time payments</p>
        <h1>Make it yours.</h1>
        <p className="checkout-intro">Choose a template and project, then select a plan. Your editor stays locked until Razorpay and our server verify the captured payment.</p>
        <CheckoutPanel templateSlug={template.slug} initialPlan={initialPlan} projects={projects} plans={plans} templates={catalog.templates.map(({ slug, name }) => ({ slug, name }))} />
      </div>
    </main>
  );
}
