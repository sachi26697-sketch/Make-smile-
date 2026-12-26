'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { ButtonLink } from '@/components/ui/button-link';
import { Icon } from '@/components/ui/icon';
import { isPaymentPlanId, type PaymentPlan, type PaymentPlanId } from '@/lib/payments/plans';
import { openRazorpayCheckout, type RazorpayCheckoutOptions, type RazorpayCheckoutResponse } from '@/lib/payments/checkout';
import { getPublishedTemplates } from '@/lib/templates/registry';

export type CheckoutProject = { id: string; title: string; status: string; templateSlug?: string };

type OrderResponse = {
  error?: string;
  alreadyPaid?: boolean;
  idempotencyKey?: string;
  checkout?: RazorpayCheckoutOptions | null;
};

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `make-smile-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type CheckoutTemplateOption = { slug: string; name: string };

export function CheckoutPanel({ templateSlug, initialPlan, projects: initialProjects, plans, templates: providedTemplates }: {
  templateSlug: string;
  initialPlan: PaymentPlanId;
  projects: CheckoutProject[];
  plans: PaymentPlan[];
  templates?: CheckoutTemplateOption[];
}) {
  const router = useRouter();
  const templates = providedTemplates ?? getPublishedTemplates();
  const [template, setTemplate] = useState(templateSlug);
  const [planId, setPlanId] = useState<PaymentPlanId>(initialPlan);
  const [projects, setProjects] = useState(initialProjects);
  const [selectedProject, setSelectedProject] = useState(initialProjects[0]?.id ?? 'new');
  const [title, setTitle] = useState('My latest memory');
  const idempotencyRef = useRef<{ context: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [verifiedProject, setVerifiedProject] = useState<string | null>(null);
  const verificationComplete = useRef(false);

  function keyFor(projectId: string, plan: PaymentPlanId) {
    const context = `${projectId}:${plan}`;
    if (idempotencyRef.current?.context === context) return idempotencyRef.current.key;
    const key = newIdempotencyKey();
    idempotencyRef.current = { context, key };
    return key;
  }

  function resetIdempotency() {
    idempotencyRef.current = null;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    verificationComplete.current = false;
    try {
      let projectId = selectedProject;
      if (projectId === 'new') {
        const response = await fetch('/api/projects', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ templateSlug: template, title }), cache: 'no-store',
        });
        const payload = await response.json().catch(() => null) as { error?: string; project?: { id: string } } | null;
        if (!response.ok || !payload?.project) throw new Error(payload?.error ?? 'Could not create the project');
        projectId = payload.project.id;
        setProjects((current) => [...current, { id: projectId!, title, status: 'draft', templateSlug: template }]);
        setSelectedProject(projectId);
      }
      const key = keyFor(projectId, planId);
      const response = await fetch('/api/payments/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, planId, idempotencyKey: key }), cache: 'no-store',
      });
      const payload = await response.json().catch(() => null) as OrderResponse | null;
      if (!response.ok || !payload) throw new Error(payload?.error ?? 'Could not create the payment order');
      if (payload.alreadyPaid) {
        setMessage('This order is already paid. Refreshing your projects will show the current access state.');
        router.refresh();
        return;
      }
      if (!payload.checkout) throw new Error('The payment order is not ready for checkout');
      if (payload.idempotencyKey) idempotencyRef.current = { context: `${projectId}:${planId}`, key: payload.idempotencyKey };
      setMessage('Complete the secure Razorpay checkout. Access is unlocked only after server verification.');
      await openRazorpayCheckout(payload.checkout, {
        onSuccess: async (response: RazorpayCheckoutResponse) => {
          const verification = await fetch('/api/payments/verify', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(response), cache: 'no-store',
          });
          const result = await verification.json().catch(() => null) as { error?: string; accessGranted?: boolean } | null;
          if (!verification.ok) throw new Error(result?.error ?? 'Payment verification is still pending. Please try again.');
          if (result?.accessGranted) {
            verificationComplete.current = true;
            setVerifiedProject(projectId);
            setMessage('Payment verified. Your editing access is now active.');
            router.refresh();
          } else {
            setMessage('The payment was captured, but editing access is not active for this project. No editor access was granted by the browser.');
          }
        },
        onDismiss: () => setMessage('Checkout closed. No editing access was granted. You can try again when ready.'),
        onFailed: () => {
          resetIdempotency();
          setMessage('Payment failed. No editing access was granted. You can try again.');
        },
        onError: (error) => {
          resetIdempotency();
          setMessage(error instanceof Error ? error.message : 'Payment verification needs attention.');
        },
      });
    } catch (error) {
      resetIdempotency();
      setMessage(error instanceof Error ? error.message : 'Checkout needs attention. No access was granted.');
    } finally {
      setBusy(false);
    }
  }

  const selectedPlan = plans.find((plan) => plan.id === planId) ?? plans[0];
  return (
    <form className="checkout-panel" onSubmit={submit}>
      <div className="checkout-step">
        <p className="eyebrow">1 · Choose your starting point</p>
        <label>Template<select value={template} onChange={(event) => setTemplate(event.target.value)}>{templates.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
        <label>Project<select value={selectedProject} onChange={(event) => setSelectedProject(event.target.value)}><option value="new">Create a new private draft</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title} · {project.status.replaceAll('_', ' ')}</option>)}</select></label>
        {selectedProject === 'new' ? <label>Project title<input value={title} maxLength={120} required onChange={(event) => setTitle(event.target.value)} /></label> : null}
      </div>
      <div className="checkout-step">
        <p className="eyebrow">2 · Choose editing time</p>
        <div className="checkout-plan-list">{plans.map((plan) => <label key={plan.id} className={`checkout-plan ${plan.id === planId ? 'selected' : ''}`}><input type="radio" name="plan" value={plan.id} checked={plan.id === planId} onChange={() => setPlanId(plan.id)} /><span><strong>{plan.name}</strong><small>{plan.duration} of editing access</small></span><b>{plan.price}</b></label>)}</div>
      </div>
      <div className="checkout-summary"><Icon name="shield" /><p>{selectedPlan ? <><strong>{selectedPlan.name}</strong> · {selectedPlan.price} one-time · {selectedPlan.duration}</> : 'Choose a plan'}</p></div>
      <button type="submit" className="button button-primary button-lg" disabled={busy || !selectedPlan}>{busy ? 'Preparing checkout…' : 'Continue to Razorpay'}<Icon name="arrow-right" /></button>
      {message ? <p className="checkout-message" role="status">{message}</p> : null}
      {verifiedProject ? <ButtonLink href={`/dashboard/projects/${verifiedProject}/edit`} icon="arrow-right">Open unlocked editor</ButtonLink> : null}
      <small className="checkout-fine-print">Closing Checkout or a failed payment never grants access. A verified webhook can complete a delayed payment later.</small>
    </form>
  );
}
